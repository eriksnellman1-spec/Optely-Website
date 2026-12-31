"use server";

import { revalidatePath } from "next/cache";

import { logPortfolioMonth } from "@/lib/data";
import { formatEur, isValidMonth, monthLabel, parseNumber, today } from "@/lib/format";
import { HOLDING_TYPES } from "@/lib/metrics";
import { createClient } from "@/lib/supabase/server";
import { UserError, attempt, back, num, str } from "./helpers";

const PATH = "/investeringar";

function done() {
  revalidatePath(PATH);
}

export async function saveHolding(fd: FormData) {
  const id = Number(fd.get("id") ?? 0);
  const res = await attempt(async () => {
    const name = str(fd, "name", 190);
    if (!name) throw new UserError("Namn är obligatoriskt.");
    const typeRaw = str(fd, "type", 20);
    const type = (HOLDING_TYPES as readonly string[]).includes(typeRaw) ? typeRaw : "Fond";
    const value = num(fd, "value", "Värde") ?? 0;
    if (value < 0) throw new UserError("Värdet kan inte vara negativt.");
    const row = { name, type, value, updated: today() };
    const db = await createClient();
    const { error } = id > 0
      ? await db.from("admin_holdings").update(row).eq("id", id)
      : await db.from("admin_holdings").insert(row);
    if (error) {
      if (/duplicate key/.test(error.message)) throw new UserError(`Det finns redan ett innehav som heter ${name}.`);
      throw new Error(error.message);
    }
    done();
    return `${name} ${id > 0 ? "uppdaterad" : "tillagd"}.`;
  });
  if (res.fel) back(id > 0 ? `${PATH}?edit=${id}` : `${PATH}?ny=1`, res, "#innehav");
  back(PATH, res);
}

export async function deleteHolding(fd: FormData) {
  const id = Number(fd.get("id") ?? 0);
  const res = await attempt(async () => {
    const db = await createClient();
    // Old transactions (from the PHP panel) would block the delete through the foreign key.
    const { error: txError } = await db.from("admin_invest_transactions").delete().eq("holding_id", id);
    if (txError) throw new Error(txError.message);
    const { error } = await db.from("admin_holdings").delete().eq("id", id);
    if (error) throw new Error(error.message);
    done();
    return "Innehavet är raderat.";
  });
  back(PATH, res);
}

/** Updates holding values directly. */
export async function updateValues(fd: FormData) {
  const res = await attempt(async () => {
    const db = await createClient();
    const { data: holdings, error } = await db.from("admin_holdings").select("id, value");
    if (error) throw new Error(error.message);
    let changed = 0;
    for (const h of holdings ?? []) {
      const raw = fd.get(`value_${h.id}`);
      const value = parseNumber(raw);
      if (value === null) continue;
      if (Number.isNaN(value) || value < 0) throw new UserError(`Ogiltigt värde: ${raw}`);
      if (Math.abs(h.value - value) > 0.004) {
        const { error: e } = await db.from("admin_holdings").update({ value, updated: today() }).eq("id", h.id);
        if (e) throw new Error(e.message);
        changed++;
      }
    }
    let msg = `${changed} innehav uppdaterade.`;
    const logMonth = str(fd, "log_month", 7);
    if (fd.get("also_log") === "on" && isValidMonth(logMonth)) {
      const total = await logPortfolioMonth(db, logMonth);
      msg += ` Totalvärdet för ${monthLabel(logMonth)} loggat: ${formatEur(total)}.`;
    }
    done();
    return msg;
  });
  back(PATH, res);
}

export async function logMonth(fd: FormData) {
  const res = await attempt(async () => {
    const month = str(fd, "month", 7);
    if (!isValidMonth(month)) throw new UserError("Välj en månad.");
    const db = await createClient();
    const total = await logPortfolioMonth(db, month, num(fd, "total", "Totalvärde"));
    done();
    return `Portföljvärdet för ${monthLabel(month)} sparat: ${formatEur(total)}.`;
  });
  back(PATH, res, "#historik");
}

export async function deleteInvestMonth(fd: FormData) {
  const month = str(fd, "month", 7);
  const res = await attempt(async () => {
    const db = await createClient();
    const { error } = await db.from("admin_invest_months").delete().eq("month", month);
    if (error) throw new Error(error.message);
    done();
    return "Månaden är raderad.";
  });
  back(PATH, res, "#historik");
}

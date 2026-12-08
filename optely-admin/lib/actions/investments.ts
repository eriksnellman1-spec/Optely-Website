"use server";

import { revalidatePath } from "next/cache";

import { loadTransactions, logPortfolioMonth, resyncHoldingUnits, setHoldingPrice } from "@/lib/data";
import { formatEur, isValidDate, isValidMonth, monthLabel, parseNumber, today } from "@/lib/format";
import { HOLDING_TYPES, TX_HOLDING_TYPES, TX_TYPES, txSummary } from "@/lib/metrics";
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
    const type = (HOLDING_TYPES as readonly string[]).includes(typeRaw) ? typeRaw : "Aktie";
    const value = num(fd, "value", "Värde") ?? 0;
    const purchase = num(fd, "purchase_value", "Köpvärde") ?? 0;
    const saving = num(fd, "monthly_saving", "Månadssparande") ?? 0;
    if (value < 0 || purchase < 0 || saving < 0) throw new UserError("Belopp kan inte vara negativa.");
    const date = str(fd, "purchase_date", 10);
    if (date && !isValidDate(date)) throw new UserError("Köpdatum är inte ett giltigt datum.");
    const row = {
      name,
      type,
      isin: str(fd, "isin", 20) || null,
      value,
      purchase_value: purchase,
      purchase_date: date || null,
      monthly_saving: saving,
      illiquid: fd.get("illiquid") === "on",
      return_pct_override: num(fd, "return_pct_override", "Avkastning"),
      updated: today(),
    };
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
    const { count } = await db
      .from("admin_invest_transactions")
      .select("id", { count: "exact", head: true })
      .eq("holding_id", id);
    if ((count ?? 0) > 0) throw new UserError("Innehavet har transaktioner. Radera dem först under Transaktioner.");
    const { error } = await db.from("admin_holdings").delete().eq("id", id);
    if (error) throw new Error(error.message);
    done();
    return "Innehavet är raderat.";
  });
  back(PATH, res);
}

/** Updates prices (value = units × price for holdings with transactions) or values directly. */
export async function updateValues(fd: FormData) {
  const res = await attempt(async () => {
    const db = await createClient();
    const units = Object.fromEntries(
      Object.entries(txSummary(await loadTransactions(db), today()).perHolding).map(([k, v]) => [k, v.units]),
    );
    const { data: holdings, error } = await db.from("admin_holdings").select("id, value, price");
    if (error) throw new Error(error.message);
    let changed = 0;
    for (const h of holdings ?? []) {
      const rawPrice = fd.get(`price_${h.id}`);
      const price = parseNumber(rawPrice);
      if (price !== null && units[h.id] !== undefined) {
        if (Number.isNaN(price) || price < 0) throw new UserError(`Ogiltig kurs: ${rawPrice}`);
        if (h.price === null || Math.abs(h.price - price) > 0.00001) changed++;
        await setHoldingPrice(db, h.id, price, units[h.id]);
        continue;
      }
      const rawValue = fd.get(`value_${h.id}`);
      const value = parseNumber(rawValue);
      if (value === null) continue;
      if (Number.isNaN(value) || value < 0) throw new UserError(`Ogiltigt värde: ${rawValue}`);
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
      msg += ` Portföljvärdet för ${monthLabel(logMonth)} loggat: ${formatEur(total)}.`;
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

export async function saveTransaction(fd: FormData) {
  const res = await attempt(async () => {
    const type = str(fd, "type", 20);
    if (!(TX_TYPES as readonly string[]).includes(type)) throw new UserError("Välj typ.");
    const date = str(fd, "date", 10);
    if (!isValidDate(date)) throw new UserError("Ange ett giltigt datum.");
    let hid = Number(fd.get("holding_id") ?? 0);
    let units = num(fd, "units", "Andelar");
    let price = num(fd, "price", "Kurs");
    const fee = num(fd, "fee", "Avgift") ?? 0;
    let amount = num(fd, "amount", "Belopp");
    if (TX_HOLDING_TYPES.includes(type) && hid <= 0) throw new UserError(`Välj innehav för ${type.toLowerCase()}.`);
    if (!TX_HOLDING_TYPES.includes(type)) hid = 0;
    if (type === "Köp" || type === "Sälj") {
      if (units === null || units <= 0) throw new UserError("Ange antal andelar.");
      // Buy: units × price + fee. Sell: units × price − fee.
      if (amount === null && price !== null) amount = Math.round((units * price + (type === "Köp" ? fee : -fee)) * 100) / 100;
      if (price === null && amount !== null) price = Math.round(((amount + (type === "Köp" ? -fee : fee)) / units) * 10000) / 10000;
    } else {
      units = null;
      price = null;
    }
    if (amount === null || amount <= 0 || fee < 0) throw new UserError("Ange ett belopp större än noll.");
    const db = await createClient();
    const { error } = await db.from("admin_invest_transactions").insert({
      date,
      type,
      holding_id: hid || null,
      units,
      price,
      fee,
      amount,
      note: str(fd, "note", 255),
    });
    if (error) throw new Error(error.message);
    // New buy/sell: keep the holding's value in step with its units when the price is known.
    if (hid > 0 && (type === "Köp" || type === "Sälj")) await resyncHoldingUnits(db, hid, price);
    done();
    return `${type} på ${formatEur(amount, 2)} sparad.`;
  });
  back(PATH, res, "#transaktioner");
}

export async function deleteTransaction(fd: FormData) {
  const id = Number(fd.get("id") ?? 0);
  const res = await attempt(async () => {
    const db = await createClient();
    const { data: t } = await db.from("admin_invest_transactions").select("holding_id, type").eq("id", id).maybeSingle();
    const { error } = await db.from("admin_invest_transactions").delete().eq("id", id);
    if (error) throw new Error(error.message);
    if (t?.holding_id && (t.type === "Köp" || t.type === "Sälj")) await resyncHoldingUnits(db, t.holding_id);
    done();
    return "Transaktionen är raderad.";
  });
  back(PATH, res, "#transaktioner");
}

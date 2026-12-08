"use server";

import { revalidatePath } from "next/cache";

import { formatEur, isValidDate, today } from "@/lib/format";
import { INVOICE_STATUSES } from "@/lib/metrics";
import { createClient } from "@/lib/supabase/server";
import { UserError, attempt, back, num, str } from "./helpers";

function dateOrNull(fd: FormData, key: string, label: string): string | null {
  const v = str(fd, key, 10);
  if (v === "") return null;
  if (!isValidDate(v)) throw new UserError(`${label} är inte ett giltigt datum.`);
  return v;
}

export async function saveInvoice(fd: FormData) {
  const id = Number(fd.get("id") ?? 0);
  const res = await attempt(async () => {
    const customer = str(fd, "customer", 190);
    if (!customer) throw new UserError("Kund är obligatoriskt.");
    const amount = num(fd, "amount", "Belopp");
    if (amount === null) throw new UserError("Ange belopp.");
    const vat = num(fd, "vat", "Moms") ?? 0;
    if (vat < 0 || vat > 100) throw new UserError("Moms ska vara mellan 0 och 100 %.");
    const status = str(fd, "status", 20);
    if (!(INVOICE_STATUSES as readonly string[]).includes(status)) throw new UserError("Välj status.");
    let paidAt = dateOrNull(fd, "paid_at", "Betaldatum");
    if (status === "Betald" && !paidAt) paidAt = today();
    const row = {
      number: str(fd, "number", 50) || null,
      customer,
      description: str(fd, "description", 500),
      amount,
      vat,
      issued: dateOrNull(fd, "issued", "Fakturadatum"),
      due: dateOrNull(fd, "due", "Förfallodag"),
      status,
      paid_at: status === "Betald" ? paidAt : null,
    };
    const db = await createClient();
    const { error } = id > 0
      ? await db.from("admin_invoices").update(row).eq("id", id)
      : await db.from("admin_invoices").insert({ ...row, source: "manuell" });
    if (error) throw new Error(error.message);
    revalidatePath("/fakturor");
    revalidatePath("/");
    return `Faktura ${row.number ?? ""} till ${customer} (${formatEur(amount, 2)}) sparad.`.replace("  ", " ");
  });
  if (res.fel) back(id > 0 ? `/fakturor?edit=${id}` : "/fakturor?ny=1", res, "#faktura");
  back("/fakturor", res);
}

export async function setInvoiceStatus(fd: FormData) {
  const id = Number(fd.get("id") ?? 0);
  const status = str(fd, "status", 20);
  const res = await attempt(async () => {
    if (!(INVOICE_STATUSES as readonly string[]).includes(status)) throw new UserError("Okänd status.");
    const db = await createClient();
    const { error } = await db
      .from("admin_invoices")
      .update({ status, paid_at: status === "Betald" ? today() : null })
      .eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/fakturor");
    revalidatePath("/");
    return `Fakturan är markerad som ${status.toLowerCase()}.`;
  });
  back("/fakturor", res);
}

export async function deleteInvoice(fd: FormData) {
  const id = Number(fd.get("id") ?? 0);
  const res = await attempt(async () => {
    const db = await createClient();
    const { error } = await db.from("admin_invoices").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/fakturor");
    revalidatePath("/");
    return "Fakturan är raderad.";
  });
  back("/fakturor", res);
}

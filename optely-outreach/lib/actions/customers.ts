"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions/types";
import { createClient } from "@/lib/supabase/server";

export async function saveOptelyCustomer(input: {
  companyId: string;
  project: string;
  invoiced: boolean;
  invoiceNote: string;
  maintenance: boolean;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("customers_optely").upsert(
    {
      company_id: input.companyId,
      project: input.project.trim() || null,
      invoiced: input.invoiced,
      invoice_note: input.invoiceNote.trim() || null,
      maintenance_agreement: input.maintenance,
    },
    { onConflict: "company_id" },
  );
  if (error) return { ok: false, error: "Kunde inte spara kunden." };
  revalidatePath("/customers");
  return { ok: true, data: undefined };
}

/** Bokningar per SBA-kund och månad (manuellt tills GoHighLevel kopplas). */
export async function saveSbaBookings(input: { companyId: string; month: string; bookings: number }): Promise<ActionResult> {
  if (!/^\d{4}-\d{2}-01$/.test(input.month)) return { ok: false, error: "Ogiltig månad." };
  const bookings = Math.max(0, Math.round(Number(input.bookings) || 0));
  const supabase = await createClient();
  const { error } = await supabase
    .from("sba_clients")
    .upsert({ company_id: input.companyId, month: input.month, bookings }, { onConflict: "company_id,month" });
  if (error) return { ok: false, error: "Kunde inte spara bokningarna." };
  revalidatePath("/customers");
  return { ok: true, data: undefined };
}

/** Belopp (€) på bolagets senaste affär, t.ex. vad en kund betalat. Tomt = inget belopp. */
export async function setDealValue(companyId: string, value: number | null): Promise<ActionResult> {
  if (value !== null && (!Number.isFinite(value) || value < 0)) return { ok: false, error: "Ogiltigt belopp." };
  const supabase = await createClient();
  const { data: deal, error: readError } = await supabase
    .from("deals")
    .select("id")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (readError) return { ok: false, error: "Kunde inte läsa affären." };
  if (!deal) return { ok: false, error: "Bolaget har ingen affär än." };
  const { error } = await supabase
    .from("deals")
    .update({ value_eur: value === null ? null : Math.round(value * 100) / 100 })
    .eq("id", deal.id);
  if (error) return { ok: false, error: "Kunde inte spara beloppet." };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

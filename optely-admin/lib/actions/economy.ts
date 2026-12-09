"use server";

import { revalidatePath } from "next/cache";

import { formatEur, isValidMonth, monthLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { UserError, attempt, back, num, str } from "./helpers";

export async function saveMonth(fd: FormData) {
  const month = str(fd, "month", 7);
  const res = await attempt(async () => {
    if (!isValidMonth(month)) throw new UserError("Välj en månad.");
    const row = {
      month,
      revenue: num(fd, "revenue", "Omsättning") ?? 0,
      mrr: num(fd, "mrr", "MRR") ?? 0,
      one_off: num(fd, "one_off", "Engångsintäkter") ?? 0,
      costs: num(fd, "costs", "Kostnader") ?? 0,
      customers: Math.round(num(fd, "customers", "Kunder") ?? 0),
      leads: Math.round(num(fd, "leads", "Leads") ?? 0),
      hours: num(fd, "hours", "Timmar") ?? 0,
      note: str(fd, "note", 2000) || null,
      cum_revenue_override: num(fd, "cum_revenue_override", "Fast kumulativ omsättning"),
      cum_net_override: num(fd, "cum_net_override", "Fast kumulativt resultat"),
    };
    if (row.customers < 0 || row.leads < 0 || row.hours < 0) throw new UserError("Kunder, leads och timmar kan inte vara negativa.");
    const db = await createClient();
    const { error } = await db.from("admin_months").upsert(row, { onConflict: "month" });
    if (error) throw new Error(error.message);
    revalidatePath("/");
    return `${monthLabel(month)} sparad: omsättning ${formatEur(row.revenue)}.`;
  });
  back(res.fel ? `/?edit=${month}` : `/?m=${month}`, res, res.fel ? "#manad" : "");
}

export async function deleteMonth(fd: FormData) {
  const month = str(fd, "month", 7);
  const res = await attempt(async () => {
    const db = await createClient();
    const { error } = await db.from("admin_months").delete().eq("month", month);
    if (error) throw new Error(error.message);
    revalidatePath("/");
    return `${monthLabel(month)} är raderad.`;
  });
  back("/", res, "#manader");
}

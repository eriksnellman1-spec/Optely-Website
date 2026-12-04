import "server-only";

import type { PauseReminder } from "@/components/ringpass/pause-reminders";
import type { OfferFilter } from "@/lib/offer";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Öppna påminnelser "Pausa i Smartlead" (SQL 0022). */
export async function loadPauseReminders(supabase: Client, offer: OfferFilter = "all"): Promise<PauseReminder[]> {
  const { data } = await supabase
    .from("tasks")
    .select("id, description, company:companies(name, offer)")
    .eq("status", "open")
    .eq("type", "other")
    .like("title", "Pausa i Smartlead:%")
    .order("created_at");
  return (data ?? [])
    .filter((t) => offer === "all" || t.company?.offer === offer)
    .map((t) => ({ id: t.id, companyName: t.company?.name ?? "", emails: t.description }));
}

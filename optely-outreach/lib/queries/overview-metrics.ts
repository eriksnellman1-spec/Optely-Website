import "server-only";

import { addDaysIso, weekStartHelsinki } from "@/lib/format";
import type { Metrics } from "@/lib/metrics";
import type { OfferFilter } from "@/lib/offer";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

const EMPTY_MONEY: Metrics["money"] = {
  won_eur: 0,
  won_count: 0,
  pipeline_eur: 0,
  pipeline_count: 0,
  call_hours: 0,
  call_booked: 0,
  days_to_meeting: null,
  meetings_held: 0,
  meetings_no_show: 0,
};

export async function loadOverviewMetrics(supabase: Client, offer: OfferFilter, weeks = 8): Promise<Metrics> {
  const { data, error } = await supabase.rpc("overview_metrics", { p_offer: offer === "all" ? undefined : offer, p_weeks: weeks });
  if (error) throw new Error("Kunde inte läsa nyckeltalen.");
  const d = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Partial<Metrics>;
  const current = weekStartHelsinki();
  return {
    from: d.from ?? "",
    weeks,
    weekList: Array.from({ length: weeks }, (_, i) => addDaysIso(current, -7 * (weeks - 1 - i))),
    funnel: d.funnel ?? [],
    weekly: d.weekly ?? [],
    call_heat: d.call_heat ?? [],
    outcomes: d.outcomes ?? [],
    email_steps: d.email_steps ?? [],
    industries: d.industries ?? [],
    money: { ...EMPTY_MONEY, ...(d.money ?? {}) },
  };
}

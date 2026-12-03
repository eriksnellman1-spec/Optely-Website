import "server-only";

import { type CallSlotConfig, slotsForDate } from "@/lib/call-slots";
import type { Json } from "@/lib/supabase/types";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type DayPlan = { channel: string; label: string };

export async function getSetting(supabase: Client, key: string): Promise<Json | null> {
  const { data } = await supabase.from("settings").select("value").eq("key", key).maybeSingle();
  return data?.value ?? null;
}

/** Dagens ringtider för topbaren, t.ex. { channel: "phone", label: "Ringtid 09:00–11:00" }. */
export function todaysPlan(slots: CallSlotConfig, today: string): DayPlan {
  if (slots.weekly.length === 0 && slots.extra.length === 0) return { channel: "off", label: "Inga ringtider inlagda" };
  const day = slotsForDate(slots, today);
  if (day.length === 0) return { channel: "off", label: "Ingen ringtid i dag" };
  return { channel: "phone", label: `Ringtid ${day.map((s) => `${s.start}–${s.end}`).join(", ")}` };
}

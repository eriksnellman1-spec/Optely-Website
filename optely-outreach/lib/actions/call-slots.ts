"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions/types";
import {
  type CallSlotConfig,
  WEEKDAYS,
  isDate,
  isTime,
  serializeCallSlots,
} from "@/lib/call-slots";
import { TIME_ZONE } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) => a.start < b.end && b.start < a.end;

/** Sparar ringtiderna (settings.call_slots). Enstaka tider och strykningar bakåt i tiden rensas bort. */
export async function saveCallSlots(config: CallSlotConfig): Promise<ActionResult> {
  const mpc = Math.round(Number(config.minutesPerCall));
  if (!Number.isFinite(mpc) || mpc < 1 || mpc > 120) return { ok: false, error: "Minuter per samtal ska vara 1–120." };

  for (const s of config.weekly) {
    if (!WEEKDAYS.includes(s.day) || !isTime(s.start) || !isTime(s.end)) return { ok: false, error: "Ogiltig tid i veckoschemat." };
    if (s.start >= s.end) return { ok: false, error: "En ringtid måste sluta efter att den börjar." };
  }
  for (const s of config.extra) {
    if (!isDate(s.date) || !isTime(s.start) || !isTime(s.end)) return { ok: false, error: "Ogiltig enstaka tid." };
    if (s.start >= s.end) return { ok: false, error: "En ringtid måste sluta efter att den börjar." };
  }
  for (const s of config.skip) {
    if (!isDate(s.date) || !isTime(s.start)) return { ok: false, error: "Ogiltig strykning." };
  }
  for (const [i, a] of config.weekly.entries()) {
    if (config.weekly.some((b, j) => j !== i && a.day === b.day && overlaps(a, b))) {
      return { ok: false, error: "Två ringtider samma veckodag överlappar." };
    }
  }

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
  const value = serializeCallSlots({
    minutesPerCall: mpc,
    weekly: [...config.weekly].sort((a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day) || a.start.localeCompare(b.start)),
    extra: config.extra.filter((s) => s.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
    skip: config.skip.filter((s) => s.date >= today),
  });

  const supabase = await createClient();
  const { error } = await supabase.from("settings").upsert({ key: "call_slots", value }, { onConflict: "key" });
  if (error) return { ok: false, error: "Kunde inte spara ringtiderna." };
  revalidatePath("/settings");
  revalidatePath("/ringpass", "layout");
  return { ok: true, data: undefined };
}

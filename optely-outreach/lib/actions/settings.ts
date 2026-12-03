"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions/types";
import { createClient } from "@/lib/supabase/server";

/** Nya bolag per ringdag (settings.ringpass.new_per_day). Övriga ringpassvärden behålls. */
export async function saveNewPerDay(newPerDay: number): Promise<ActionResult> {
  const n = Math.round(Number(newPerDay));
  if (!Number.isFinite(n) || n < 0 || n > 200) return { ok: false, error: "Ange ett tal mellan 0 och 200." };
  const supabase = await createClient();
  const { data, error: readError } = await supabase.from("settings").select("value").eq("key", "ringpass").maybeSingle();
  if (readError) return { ok: false, error: "Kunde inte läsa inställningen." };
  const current = data?.value && typeof data.value === "object" && !Array.isArray(data.value) ? data.value : {};
  const { error } = await supabase
    .from("settings")
    .upsert({ key: "ringpass", value: { ...current, new_per_day: n } }, { onConflict: "key" });
  if (error) return { ok: false, error: "Kunde inte spara." };
  revalidatePath("/settings");
  return { ok: true, data: undefined };
}

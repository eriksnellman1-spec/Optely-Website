"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions/types";
import { createClient } from "@/lib/supabase/server";

/** Reserv om inkorgen inte syns: markera att Erik har svarat, så startar uppföljningen. */
export async function markReplied(input: { companyId: string | null; partnerId: string | null }): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("conversation_outbound", {
    p_company: input.companyId ?? undefined,
    p_partner: input.partnerId ?? undefined,
  });
  if (error) return { ok: false, error: "Kunde inte spara." };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/** Ett steg i uppföljningen är gjort (t.ex. uppföljningsmejlet skickat). */
export async function completeConversationStep(taskId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ status: "done", completed_at: new Date().toISOString() })
    .eq("id", taskId)
    .not("conversation_step", "is", null);
  if (error) return { ok: false, error: "Kunde inte spara." };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

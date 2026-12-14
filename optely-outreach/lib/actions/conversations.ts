"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions/types";
import { createClient } from "@/lib/supabase/server";

/** Reserv om inkorgen inte syns: markera att Erik har svarat, så startar uppföljningen. */
export async function markReplied(input: {
  companyId: string | null;
  partnerId: string | null;
}): Promise<ActionResult> {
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
export async function completeConversationStep(
  taskId: string,
): Promise<ActionResult> {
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

const OWN_INBOX = /^[^@\s]+@(optely-team\.com|getoptely\.com)$/i;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Skicka agentens svarsförslag (eventuellt redigerat) från samma Smartlead-inkorg som kontakten svarade till.
 * Mejlet går via n8n (Hostinger SMTP). Sedan startar uppföljningen som när Erik svarar själv.
 */
export async function sendDraft(input: {
  conversationId: string;
  subject: string;
  body: string;
}): Promise<ActionResult> {
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (!subject || !body) return { ok: false, error: "Ämne och text behövs." };
  if (/\[tid/i.test(body)) return { ok: false, error: "Fyll i tiderna först." };

  const url = process.env.N8N_SEND_EMAIL_URL;
  const secret = process.env.WEBHOOK_SECRET;
  if (!url || !secret)
    return {
      ok: false,
      error: "Utskicket är inte kopplat än (N8N_SEND_EMAIL_URL saknas).",
    };

  const supabase = await createClient();
  const { data: conv } = await supabase
    .from("conversations")
    .select("id, company_id, partner_id, email, inbox, draft_status")
    .eq("id", input.conversationId)
    .maybeSingle();
  if (!conv) return { ok: false, error: "Hittade inte konversationen." };
  if (conv.draft_status === "sent")
    return { ok: false, error: "Svaret är redan skickat." };
  if (!conv.inbox || !OWN_INBOX.test(conv.inbox))
    return { ok: false, error: "Vet inte vilken inkorg svaret ska gå från." };
  if (!conv.email || !EMAIL.test(conv.email))
    return { ok: false, error: "Kontakten saknar e-postadress." };

  // Spärra dubbelklick: bara ett väntande förslag kan skickas.
  const { data: locked } = await supabase
    .from("conversations")
    .update({
      draft_status: "sent",
      draft_subject: subject,
      draft_body: body,
      draft_sent_at: new Date().toISOString(),
    })
    .eq("id", conv.id)
    .eq("draft_status", "pending")
    .select("id");
  if (!locked?.length) return { ok: false, error: "Svaret är redan skickat." };

  let sent = false;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-optely-secret": secret,
      },
      body: JSON.stringify({ from: conv.inbox, to: conv.email, subject, body }),
      cache: "no-store",
    });
    sent = res.ok;
  } catch {
    sent = false;
  }
  if (!sent) {
    await supabase
      .from("conversations")
      .update({ draft_status: "pending", draft_sent_at: null })
      .eq("id", conv.id);
    return {
      ok: false,
      error: "Mejlet gick inte iväg. Försök igen om en stund.",
    };
  }

  await supabase.rpc("conversation_outbound", {
    p_company: conv.company_id ?? undefined,
    p_partner: conv.partner_id ?? undefined,
  });
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/** Erik vill skriva själv: förslaget göms. */
export async function dismissDraft(
  conversationId: string,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("conversations")
    .update({ draft_status: "dismissed" })
    .eq("id", conversationId)
    .eq("draft_status", "pending");
  if (error) return { ok: false, error: "Kunde inte spara." };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

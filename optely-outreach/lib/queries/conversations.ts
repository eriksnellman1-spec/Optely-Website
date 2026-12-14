import "server-only";

import type { OfferFilter } from "@/lib/offer";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type ConversationState =
  | "your_turn"
  | "waiting"
  | "snoozed"
  | "dormant"
  | "closed";

export type ConversationItem = {
  id: string;
  companyId: string | null;
  partnerId: string | null;
  name: string;
  kind: "bolag" | "partner";
  contactName: string | null;
  email: string | null;
  state: ConversationState;
  lastInAt: string | null;
  lastOutAt: string | null;
  text: string | null;
  category: string | null;
  priority: number;
  summary: string | null;
  referral: string | null;
  remindAt: string | null;
  nextTaskId: string | null;
  nextTaskTitle: string | null;
  nextTaskDue: string | null;
  nextTaskType: string | null;
  /** Den Smartlead-inkorg kontakten svarade till (svaret skickas därifrån). */
  inbox: string | null;
  /** Svarsförslag från agenten, bara när det väntar på att skickas. */
  draft: { subject: string; body: string } | null;
};

export type ConversationData = {
  yourTurn: ConversationItem[];
  waiting: ConversationItem[];
  snoozed: ConversationItem[];
};

/** "Din tur" och "Väntar på svar" (konversationer efter att någon svarat). */
export async function loadConversations(
  supabase: Client,
  offer: OfferFilter,
): Promise<ConversationData> {
  let q = supabase
    .from("conversation_list")
    .select("*")
    .or("state.in.(your_turn,waiting,snoozed),draft_status.eq.pending")
    .order("last_in_at", { ascending: false })
    .limit(200);
  if (offer !== "all") q = q.eq("offer", offer);
  const { data } = await q;

  const items: ConversationItem[] = (data ?? [])
    .filter((r) => r.id)
    .map((r) => ({
      id: r.id as string,
      companyId: r.company_id,
      partnerId: r.partner_id,
      name: r.name ?? "Okänd",
      kind: r.kind === "partner" ? "partner" : "bolag",
      contactName: r.contact_name,
      email: r.email,
      state: (r.state ?? "your_turn") as ConversationState,
      lastInAt: r.last_in_at,
      lastOutAt: r.last_out_at,
      text: r.last_in_text,
      category: r.ai_category,
      priority: r.ai_priority ?? 2,
      summary: r.ai_summary,
      referral: r.ai_referral,
      remindAt: r.remind_at,
      nextTaskId: r.next_task_id,
      nextTaskTitle: r.next_task_title,
      nextTaskDue: r.next_task_due,
      nextTaskType: r.next_task_type,
      inbox: r.inbox,
      draft:
        r.draft_status === "pending" && r.draft_body
          ? {
              subject:
                r.draft_subject ??
                (r.in_subject
                  ? `Re: ${r.in_subject.replace(/^(re|sv|vs):\s*/i, "")}`
                  : "Re:"),
              body: r.draft_body,
            }
          : null,
    }));

  const byPrio = (a: ConversationItem, b: ConversationItem) =>
    a.priority - b.priority ||
    (b.lastInAt ?? "").localeCompare(a.lastInAt ?? "");
  return {
    // Ett väntande svarsförslag visas under Din tur tills det är skickat, även för nej tack och "hör av dig i mars".
    yourTurn: items
      .filter((i) => i.state === "your_turn" || i.draft)
      .sort(byPrio),
    waiting: items
      .filter((i) => i.state === "waiting")
      .sort((a, b) =>
        (a.nextTaskDue ?? "9").localeCompare(b.nextTaskDue ?? "9"),
      ),
    snoozed: items
      .filter((i) => i.state === "snoozed" && !i.draft)
      .sort((a, b) => (a.remindAt ?? "").localeCompare(b.remindAt ?? "")),
  };
}

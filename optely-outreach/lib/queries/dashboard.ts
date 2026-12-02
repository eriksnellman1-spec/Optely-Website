import "server-only";

import { TIME_ZONE, addDaysIso } from "@/lib/format";
import type { OfferFilter } from "@/lib/offer";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type OverdueItem = {
  id: string;
  kind: "deal" | "partner";
  name: string;
  title: string;
  due: string;
  href: string;
};

export type ActionCounts = {
  replies: number;
  calls: number;
  overdue: OverdueItem[];
  meetings: number;
};

const helsinkiDay = (d: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(d));

/**
 * "Behöver åtgärdas nu" på Översikt. Samtal blir aldrig försenade (beslut 2026-12-02),
 * så försenat gäller bara mejl- och mötessteg.
 */
export async function loadActionCounts(supabase: Client, tomorrowIso: string, offer: OfferFilter): Promise<ActionCounts> {
  const todayStart = new Date(new Date(tomorrowIso).getTime() - 86_400_000).toISOString();
  const today = helsinkiDay(new Date());
  const withPartners = offer !== "sba";

  let notices = supabase.from("notices").select("task_id", { count: "exact", head: true });
  let queue = supabase.from("ringpass_queue").select("task_id", { count: "exact", head: true });
  let followups = supabase.from("followup_calls").select("ref_id", { count: "exact", head: true });
  if (offer !== "all") {
    notices = notices.eq("offer", offer);
    queue = queue.eq("offer", offer);
    followups = followups.eq("offer", offer);
  }

  const [noticesRes, queueRes, followupsRes, partnerReplies, dealsRes, partnersRes, meetingsRes] = await Promise.all([
    notices,
    queue,
    followups,
    withPartners
      ? supabase.from("partner_next_step").select("id", { count: "exact", head: true }).eq("step", "reply")
      : Promise.resolve({ count: 0 }),
    supabase
      .from("deals")
      .select("id, next_action, next_action_at, next_action_channel, offer, company:companies(name)")
      .neq("stage", "forlorad")
      .not("next_action", "is", null)
      .lt("next_action_at", todayStart)
      .order("next_action_at")
      .limit(50),
    withPartners
      ? supabase
          .from("partner_next_step")
          .select("id, name, step_label, due_date")
          .eq("overdue", true)
          .order("due_date")
          .limit(50)
      : Promise.resolve({ data: [] as { id: string | null; name: string | null; step_label: string | null; due_date: string | null }[] }),
    supabase
      .from("meetings")
      .select("id, starts_at, company:companies(offer)")
      .eq("status", "scheduled")
      .gte("starts_at", todayStart)
      .lt("starts_at", tomorrowIso),
  ]);

  const deals: OverdueItem[] = (dealsRes.data ?? [])
    .filter((d) => d.next_action_channel !== "samtal" && (offer === "all" || d.offer === offer))
    .map((d) => ({
      id: d.id,
      kind: "deal",
      name: d.company?.name ?? "Bolag",
      title: d.next_action ?? "",
      due: d.next_action_at ? helsinkiDay(d.next_action_at) : today,
      href: "/pipeline",
    }));
  const partners: OverdueItem[] = (partnersRes.data ?? [])
    .filter((p) => p.id)
    .map((p) => ({
      id: p.id as string,
      kind: "partner",
      name: p.name ?? "Partner",
      title: p.step_label ?? "",
      due: p.due_date ?? today,
      href: "/partners",
    }));

  return {
    replies: (noticesRes.count ?? 0) + (partnerReplies.count ?? 0),
    calls: (queueRes.count ?? 0) + (followupsRes.count ?? 0),
    overdue: [...deals, ...partners].sort((a, b) => a.due.localeCompare(b.due)),
    meetings: (meetingsRes.data ?? []).filter((m) => offer === "all" || m.company?.offer === offer).length,
  };
}

export type PartnerWeek = { week: string; contacted: number; replies: number; booked: number };

/** Partnerkanalen vecka för vecka: mejlade partner, partner som svarat, möten bokade (blev aktiv partner). */
export async function loadPartnerWeeks(supabase: Client, weeks: string[]): Promise<PartnerWeek[]> {
  const from = weeks[weeks.length - 1];
  const fromIso = new Date(addDaysIso(from, -1) + "T00:00:00Z").toISOString();
  const [mailsRes, bookedRes] = await Promise.all([
    supabase.from("partner_emails").select("partner_id, direction, occurred_at").gte("occurred_at", fromIso).limit(10000),
    supabase.from("partners").select("became_partner_at").gte("became_partner_at", fromIso),
  ]);
  const mails = mailsRes.data ?? [];
  const booked = bookedRes.data ?? [];

  return weeks.map((w) => {
    const end = addDaysIso(w, 7);
    const inWeek = (iso: string) => {
      const d = helsinkiDay(iso);
      return d >= w && d < end;
    };
    const uniq = (dir: string) =>
      new Set(mails.filter((m) => m.direction === dir && inWeek(m.occurred_at)).map((m) => m.partner_id)).size;
    return {
      week: w,
      contacted: uniq("sent"),
      replies: uniq("received"),
      booked: booked.filter((b) => b.became_partner_at && inWeek(b.became_partner_at)).length,
    };
  });
}

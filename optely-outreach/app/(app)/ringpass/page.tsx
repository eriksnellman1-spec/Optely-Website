import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, MessageSquareReply, Phone } from "lucide-react";

import { OfferBadge } from "@/components/offer/offer-badge";
import { PauseReminders } from "@/components/ringpass/pause-reminders";
import { SlotPlan } from "@/components/ringpass/slot-plan";
import { Button } from "@/components/ui/button";
import { type PlannedCall, distributeCalls, parseCallSlots } from "@/lib/call-slots";
import { TIME_ZONE, formatTime, startOfTomorrowHelsinki } from "@/lib/format";
import { offersFor } from "@/lib/offer";
import { getOfferFilter } from "@/lib/offer-server";
import { loadFollowups } from "@/lib/queries/followups";
import { loadPauseReminders } from "@/lib/queries/pause-reminders";
import { loadWeeklyStats } from "@/lib/queries/stats";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Idag" };

function Num({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2">
      <div className="truncate text-[11px] text-muted-foreground">{label}</div>
      <div className="font-mono text-xl tabular-nums">{value}</div>
      <div className="text-[10px] tracking-wide text-subtle uppercase">{sub}</div>
    </div>
  );
}

function Column({
  title,
  icon: Icon,
  count,
  children,
  className,
}: {
  title: string;
  icon: typeof Phone;
  count: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={cn("flex min-h-0 flex-col rounded-lg border border-border bg-surface", className)}>
      <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <Icon className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-medium">{title}</h2>
        <span className="font-mono text-xs text-subtle">{count}</span>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  );
}

/** Idag: dagens viktigaste siffror och dagens program på en skärm (beslut 2026-12-03). */
export default async function TodayPage({ searchParams }: PageProps<"/ringpass">) {
  const offer = await getOfferFilter(searchParams);
  const supabase = await createClient();
  const tomorrow = startOfTomorrowHelsinki();
  const startOfToday = new Date(new Date(tomorrow).getTime() - 86_400_000).toISOString();

  let queueQuery = supabase
    .from("ringpass_queue")
    .select(
      "task_id, task_type, title, description, reply_id, attempt, coldmail_step, company_name, first_name, last_name, role, phone, city, industry, employees, website, company_notes, previous_calls, offer",
    )
    .order("priority")
    .order("due_at")
    .limit(300);
  if (offer !== "all") queueQuery = queueQuery.eq("offer", offer);
  let followupQuery = supabase.from("followup_calls").select("kind, ref_id, name, title, offer").order("due_date");
  if (offer !== "all") followupQuery = followupQuery.eq("offer", offer);
  let todayQuery = supabase
    .from("activities")
    .select("channel, type, outcome")
    .in("channel", ["samtal", "möte"])
    .gte("occurred_at", startOfToday)
    .lt("occurred_at", tomorrow);
  if (offer !== "all") todayQuery = todayQuery.eq("offer", offer);

  const [queueRes, followupRes, slotsRes, todayRes, stats, followups, scriptsRes, pauses] = await Promise.all([
    queueQuery,
    followupQuery,
    supabase.from("settings").select("value").eq("key", "call_slots").maybeSingle(),
    todayQuery,
    loadWeeklyStats(supabase, offer, 1),
    loadFollowups(supabase, tomorrow, offer),
    supabase
      .from("context_entries")
      .select("id, kind, title, content, offer")
      .in("kind", ["script", "objection"])
      .eq("is_active", true)
      .order("sort_order"),
    loadPauseReminders(supabase, offer),
  ]);
  if (queueRes.error) throw new Error("Kunde inte läsa dagens samtal.");

  // Siffror: i dag + denna vecka.
  const todayRows = todayRes.data ?? [];
  const called = todayRows.filter((a) => a.channel === "samtal").length;
  const answered = todayRows.filter((a) => a.channel === "samtal" && !["no_answer", "voicemail"].includes(a.outcome ?? "")).length;
  const bookedToday = todayRows.filter((a) => a.channel === "möte" && a.type === "bokat").length;
  const week = offersFor(offer).reduce(
    (s, o) => {
      const r = stats.get(stats.weeks[0], o, "alla");
      return { contacted: s.contacted + r.contacted, booked: s.booked + r.booked, won: s.won + r.won };
    },
    { contacted: 0, booked: 0, won: 0 },
  );

  // Samtalen fördelade på ringtiderna.
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  const todayIso = `${parts.year}-${parts.month}-${parts.day}`;
  const nowMinutes = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
  const slotConfig = parseCallSlots(slotsRes.data?.value);
  const planned: PlannedCall[] = [
    ...(followupRes.data ?? []).flatMap((f) =>
      f.ref_id && (f.kind === "partner" || f.kind === "deal")
        ? [
            {
              key: `${f.kind}-${f.ref_id}`,
              name: f.name ?? "",
              kind: f.kind === "partner" ? ("partnersekvens" as const) : ("uppfoljning" as const),
              detail: f.title,
              href: "/ringpass/pass#uppfoljning",
            },
          ]
        : [],
    ),
    ...queueRes.data.flatMap((q) => {
      if (!q.task_id) return [];
      const isReply = Boolean(q.reply_id) || (q.title ?? "").startsWith("Svar:");
      const contact = [q.first_name, q.last_name].filter(Boolean).join(" ") || null;
      const label = isReply
        ? "Svar: boka behovssamtal"
        : q.coldmail_step
          ? `Samtal efter mejl ${q.coldmail_step}${q.coldmail_step === 2 ? " + sms" : ""}`
          : q.attempt
            ? `Kallt samtal, försök ${q.attempt}`
            : null;
      return [
        {
          key: `task-${q.task_id}`,
          name: q.company_name ?? "",
          kind: isReply
            ? ("svar" as const)
            : q.coldmail_step
              ? ("sekvens" as const)
              : q.task_type === "follow_up"
                ? ("uppfoljning" as const)
                : ("kall" as const),
          detail: q.coldmail_step
            ? `efter mejl ${q.coldmail_step}${q.coldmail_step === 2 ? " + sms" : ""}`
            : !isReply && q.attempt && q.attempt > 1
              ? `försök ${q.attempt}`
              : contact,
          href: `/ringpass/pass?task=${q.task_id}`,
          card: {
            taskId: q.task_id,
            companyName: q.company_name ?? "",
            offer: q.offer,
            label,
            contactName: contact,
            firstName: q.first_name,
            role: q.role,
            phone: q.phone,
            city: q.city,
            industry: q.industry,
            employees: q.employees,
            website: q.website,
            notes: q.company_notes,
            description: q.description,
            previousCalls: q.previous_calls ?? 0,
          },
        },
      ];
    }),
  ];
  const plan = distributeCalls(slotConfig, planned, todayIso, nowMinutes);
  const hasSlots = slotConfig.weekly.length > 0 || slotConfig.extra.length > 0;

  const meetings = followups.meetings.filter((m) => m.isToday);
  const replies = [
    ...followups.notices.map((n) => ({
      key: `n-${n.task_id}`,
      name: n.company_name ?? "",
      label: n.kind === "reply" ? "Svar" : `Tips från ${n.partner_name ?? "partner"}`,
      offer: n.offer,
    })),
    ...followups.partners
      .filter((p) => p.step === "reply")
      .map((p) => ({ key: `p-${p.partnerId}`, name: p.name, label: "Partnersvar", offer: "optely" as const })),
  ];

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-9.5rem)] lg:min-h-[30rem]">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold tracking-tight">Idag</h1>
        <span className="text-sm text-muted-foreground">
          <span className="font-mono tabular-nums">{planned.length}</span> samtal i kö
        </span>
        <Button size="sm" className="ml-auto" asChild>
          <Link href="/ringpass/pass">
            <Phone /> Starta ringsession
          </Link>
        </Button>
      </div>

      <PauseReminders items={pauses} />

      <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
        <Num label="Ringda" value={called} sub="i dag" />
        <Num label="Svarade" value={answered} sub="i dag" />
        <Num label="Bokade möten" value={bookedToday} sub="i dag" />
        <Num label="Kontaktade" value={week.contacted} sub="denna vecka" />
        <Num label="Bokade möten" value={week.booked} sub="denna vecka" />
        <Num label="Kunder" value={week.won} sub="denna vecka" />
      </div>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <SlotPlan groups={plan.groups} unplaced={plan.unplaced} hasSlots={hasSlots} scripts={scriptsRes.data ?? []} className="max-lg:max-h-[70dvh]" />

        <div className="grid min-h-0 gap-4 lg:grid-rows-2">
          <Column title="Möten i dag" icon={CalendarClock} count={meetings.length}>
            {meetings.length === 0 ? (
              <p className="px-4 py-3 text-sm text-subtle">Inga möten i dag.</p>
            ) : (
              <ul className="divide-y divide-border">
                {meetings.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <span className="w-12 shrink-0 font-mono tabular-nums">{formatTime(m.starts_at)}</span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{m.companyName}</span>
                      {m.contactName && <span className="text-muted-foreground"> · {m.contactName}</span>}
                    </span>
                    <OfferBadge offer={m.offer} />
                  </li>
                ))}
              </ul>
            )}
          </Column>

          <Column title="Svar att behandla" icon={MessageSquareReply} count={replies.length}>
            {replies.length === 0 ? (
              <p className="px-4 py-3 text-sm text-subtle">Inga nya svar.</p>
            ) : (
              <ul className="divide-y divide-border">
                {replies.map((r) => (
                  <li key={r.key}>
                    <Link href="/#svar" className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-surface-2">
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium">{r.name}</span>
                        <span className="text-muted-foreground"> · {r.label}</span>
                      </span>
                      <OfferBadge offer={r.offer} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Column>
        </div>
      </div>
    </div>
  );
}

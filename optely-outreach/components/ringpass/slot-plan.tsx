import Link from "next/link";
import { Clock, Settings } from "lucide-react";

import { CALL_KIND_LABEL, type CallKind, type PlannedCall, type SlotGroup, WEEKDAY_LABEL, weekdayOf } from "@/lib/call-slots";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { CallCardButton } from "./call-card";
import type { ScriptEntry } from "./script-panel";

const KIND_CLS: Record<CallKind, string> = {
  svar: "bg-status-green/15 text-status-green",
  sekvens: "bg-status-blue/15 text-status-blue",
  partnersekvens: "bg-brand/15 text-brand",
  uppfoljning: "bg-status-blue/15 text-status-blue",
  kall: "bg-surface-2 text-muted-foreground",
};

export function KindBadge({ kind }: { kind: CallKind }) {
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center rounded px-1.5 text-[10px] font-semibold tracking-wide uppercase", KIND_CLS[kind])}>
      {CALL_KIND_LABEL[kind]}
    </span>
  );
}

function Row({ call, scripts }: { call: PlannedCall; scripts: ScriptEntry[] }) {
  const body = (
    <>
      <KindBadge kind={call.kind} />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">{call.name}</span>
        {call.detail && <span className="text-muted-foreground"> · {call.detail}</span>}
      </span>
    </>
  );
  return (
    <li>
      {call.card ? (
        <CallCardButton data={call.card} scripts={scripts}>
          {body}
        </CallCardButton>
      ) : call.href ? (
        <Link href={call.href} className="flex items-center gap-2 px-4 py-1.5 text-sm hover:bg-surface-2">
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-2 px-4 py-1.5 text-sm">{body}</div>
      )}
    </li>
  );
}

const dayLabel = (g: SlotGroup) =>
  g.isToday ? "I dag" : `${WEEKDAY_LABEL[weekdayOf(g.date)]} ${formatDate(g.date + "T12:00:00Z")}`;

/** Överst på Idag: samtalen fördelade på ringtiderna. */
export function SlotPlan({
  groups,
  unplaced,
  hasSlots,
  scripts,
  className,
}: {
  groups: SlotGroup[];
  unplaced: PlannedCall[];
  hasSlots: boolean;
  scripts: ScriptEntry[];
  className?: string;
}) {
  const total = groups.reduce((n, g) => n + g.calls.length, 0) + unplaced.length;

  return (
    <section aria-label="Ringtider" className={cn("flex min-h-0 flex-col rounded-lg border border-border bg-surface", className)}>
      <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <Clock className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-medium">Ringtider</h2>
        <span className="font-mono text-xs text-subtle">{total} samtal</span>
        <Link href="/settings" className="ml-auto flex items-center gap-1 text-xs text-subtle hover:text-foreground">
          <Settings className="size-3.5" /> Ändra tider
        </Link>
      </header>

      {total === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">Inga samtal i kö just nu.</p>
      ) : !hasSlots ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <p className="px-4 py-3 text-sm text-muted-foreground">
            Inga ringtider inlagda. Lägg in när du kan ringa under{" "}
            <Link href="/settings" className="underline underline-offset-2">
              Inställningar
            </Link>{" "}
            så fördelas samtalen på tiderna.
          </p>
          <ul className="pb-2">
            {unplaced.map((c) => (
              <Row key={c.key} call={c} scripts={scripts} />
            ))}
          </ul>
        </div>
      ) : (
        <div className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
          {groups
            .filter((g) => g.calls.length > 0)
            .map((g) => (
              <div key={`${g.date}-${g.start}`}>
                <div className="flex items-center gap-2 px-4 pt-3 pb-1 text-xs">
                  <span className={cn("font-medium", g.isNow ? "text-brand" : "text-foreground")}>{dayLabel(g)}</span>
                  <span className="font-mono tabular-nums">
                    {g.start}–{g.end}
                  </span>
                  {g.isNow && <span className="text-brand">pågår</span>}
                  <span className="ml-auto text-subtle">
                    {g.calls.length} / {g.capacity} samtal
                  </span>
                </div>
                <ul className="pb-2">
                  {g.calls.map((c) => (
                    <Row key={c.key} call={c} scripts={scripts} />
                  ))}
                </ul>
              </div>
            ))}
          {unplaced.length > 0 && (
            <div>
              <div className="px-4 pt-3 pb-1 text-xs text-muted-foreground">
                Ryms inte på ringtiderna de kommande två veckorna ({unplaced.length})
              </div>
              <ul className="pb-2">
                {unplaced.map((c) => (
                  <Row key={c.key} call={c} scripts={scripts} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

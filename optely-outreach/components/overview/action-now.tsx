import Link from "next/link";
import { CalendarClock, CircleCheck, Clock, Hourglass, MessageSquareReply, Phone, Reply } from "lucide-react";

import { formatDate } from "@/lib/format";
import type { ActionCounts } from "@/lib/queries/dashboard";
import { cn } from "@/lib/utils";

function Tile({
  href,
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  href: string;
  icon: typeof Phone;
  label: string;
  value: number;
  hint: string;
  tone: "green" | "blue" | "yellow";
}) {
  const active = value > 0;
  return (
    <Link
      href={href}
      className={cn(
        "group rounded-md border p-3 transition-colors",
        active ? "border-border-strong bg-background hover:bg-surface-2" : "border-border bg-background/40 text-muted-foreground",
      )}
    >
      <div className="flex items-center gap-1.5 text-xs">
        <Icon
          className={cn(
            "size-3.5",
            !active && "text-subtle",
            active && tone === "green" && "text-status-green",
            active && tone === "blue" && "text-status-blue",
            active && tone === "yellow" && "text-status-yellow",
          )}
        />
        {label}
      </div>
      <div className={cn("mt-1 font-mono text-2xl tabular-nums", !active && "text-subtle")}>{value}</div>
      <div className="mt-0.5 text-xs text-subtle group-hover:text-muted-foreground">{hint}</div>
    </Link>
  );
}

/** Överst på Översikt: det som behöver göras nu. */
export function ActionNow({ data, yourTurn = 0, waiting = 0 }: { data: ActionCounts; yourTurn?: number; waiting?: number }) {
  const { replies, calls, overdue, meetings } = data;
  const total = replies + calls + overdue.length + meetings + yourTurn;

  return (
    <section aria-label="Behöver åtgärdas nu" className="rounded-lg border border-border bg-surface">
      <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-medium">Behöver åtgärdas nu</h2>
        {total === 0 && (
          <span className="ml-auto flex items-center gap-1 text-xs text-status-green">
            <CircleCheck className="size-3.5" /> Inget att göra just nu
          </span>
        )}
      </header>
      <div className="grid grid-cols-2 gap-2 p-4 md:grid-cols-3">
        <Tile href="#svar" icon={MessageSquareReply} label="Svar att behandla" value={replies} hint="Bolag och partner" tone="green" />
        <Tile href="/ringpass" icon={Phone} label="Samtal i dag" value={calls} hint="Ringkö + uppföljning" tone="blue" />
        <Tile href="#forsenat" icon={Clock} label="Försenade steg" value={overdue.length} hint="Mejl och möten" tone="yellow" />
        <Tile href="#svar" icon={CalendarClock} label="Möten i dag" value={meetings} hint="Bokade" tone="blue" />
        <Tile href="#konversationer" icon={Reply} label="Din tur" value={yourTurn} hint="De har svarat, du inte än" tone="green" />
        <Tile href="#konversationer" icon={Hourglass} label="Väntar på svar" value={waiting} hint="Du har svarat, de är tysta" tone="blue" />
      </div>
      {overdue.length > 0 && (
        <div id="forsenat" className="scroll-mt-20 border-t border-border">
          <div className="px-4 pt-3 pb-1 text-xs text-muted-foreground">Försenade nästa steg</div>
          <ul className="divide-y divide-border">
            {overdue.map((o) => (
              <li key={`${o.kind}-${o.id}`}>
                <Link href={o.href} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-surface-2">
                  <span className="w-16 shrink-0 text-[11px] tracking-wide text-subtle uppercase">
                    {o.kind === "partner" ? "Partner" : "Bolag"}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{o.name}</span>
                    <span className="text-muted-foreground"> · {o.title}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-status-yellow tabular-nums">
                    {formatDate(o.due + "T12:00:00Z")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

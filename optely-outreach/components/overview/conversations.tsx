"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Reply, Send, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  completeConversationStep,
  dismissDraft,
  markReplied,
  sendDraft,
} from "@/lib/actions/conversations";
import { formatDate, formatRelative } from "@/lib/format";
import type {
  ConversationData,
  ConversationItem,
} from "@/lib/queries/conversations";
import { cn } from "@/lib/utils";

const CATEGORY: Record<string, { label: string; tone: string }> = {
  interested: { label: "Intresserad", tone: "text-status-green" },
  question: { label: "Fråga", tone: "text-status-green" },
  later: { label: "Senare", tone: "text-status-blue" },
  wrong_person: { label: "Fel person", tone: "text-status-yellow" },
  no: { label: "Nej tack", tone: "text-status-red" },
  unsubscribe: { label: "Avregistrera", tone: "text-status-red" },
  other: { label: "Övrigt", tone: "text-muted-foreground" },
};

const PRIO = ["", "Hög", "Normal", "Låg"];

function href(c: ConversationItem) {
  return c.companyId ? `/contacts/${c.companyId}` : "/partners";
}

function Who({ c }: { c: ConversationItem }) {
  return (
    <Link href={href(c)} className="min-w-0 truncate hover:underline">
      <span className="font-medium">{c.name}</span>
      {c.contactName && (
        <span className="text-muted-foreground"> · {c.contactName}</span>
      )}
      <span className="ml-1.5 text-[11px] tracking-wide text-subtle uppercase">
        {c.kind}
      </span>
    </Link>
  );
}

/** Agentens svarsförslag i Eriks ton. Erik kan ändra texten och skicka direkt. */
function DraftBox({
  c,
}: {
  c: ConversationItem & { draft: { subject: string; body: string } };
}) {
  const [pending, start] = useTransition();
  const [subject, setSubject] = useState(c.draft.subject);
  const [body, setBody] = useState(c.draft.body);
  const [gone, setGone] = useState(false);
  // Agenten lämnar mötestiderna tomma ("[tid 1] eller [tid 2]") så att Erik fyller i dem själv.
  const needsTimes = /\[tid/i.test(body);
  if (gone) return null;
  return (
    <div className="mt-2 ml-15 space-y-2 rounded-md border border-border bg-background p-3">
      <div className="flex flex-wrap items-baseline gap-x-2 text-[11px] text-subtle">
        <span className="font-medium text-muted-foreground">Svarsförslag</span>
        <span className="truncate">
          från {c.inbox} till {c.email}
        </span>
      </div>
      <Input
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        aria-label="Ämne"
        className="h-8 text-sm"
        disabled={pending}
      />
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label="Svarstext"
        rows={Math.min(12, Math.max(4, body.split("\n").length + 1))}
        className="text-sm"
        disabled={pending}
      />
      <div className="flex items-center justify-end gap-2">
        {needsTimes && (
          <span className="mr-auto text-xs text-status-yellow">
            Fyll i tiderna där det står [tid]
          </span>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await dismissDraft(c.id);
              if (!r.ok) toast.error(r.error);
              else setGone(true);
            })
          }
        >
          <X /> Skriv själv
        </Button>
        <Button
          size="sm"
          disabled={pending || needsTimes || !subject.trim() || !body.trim()}
          title={needsTimes ? "Fyll i tiderna först" : undefined}
          onClick={() =>
            start(async () => {
              const r = await sendDraft({
                conversationId: c.id,
                subject,
                body,
              });
              if (!r.ok) toast.error(r.error);
              else {
                setGone(true);
                toast.success(
                  `Skickat till ${c.email}. Uppföljningen är inlagd.`,
                );
              }
            })
          }
        >
          <Send /> {pending ? "Skickar…" : "Skicka"}
        </Button>
      </div>
    </div>
  );
}

function YourTurnRow({ c }: { c: ConversationItem }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const cat = c.category ? CATEGORY[c.category] : null;
  return (
    <li className="px-4 py-2.5">
      <div className="flex items-center gap-3 text-sm">
        <span
          className={cn(
            "w-12 shrink-0 text-xs",
            c.priority === 1 ? "font-medium text-status-green" : "text-subtle",
          )}
          title="Prioritet"
        >
          {PRIO[c.priority] ?? "Normal"}
        </span>
        <div className="min-w-0 flex-1">
          <Who c={c} />
        </div>
        {cat && (
          <span className={cn("hidden shrink-0 text-xs sm:inline", cat.tone)}>
            {cat.label}
          </span>
        )}
        <span className="hidden shrink-0 font-mono text-xs text-subtle tabular-nums sm:inline">
          {formatRelative(c.lastInAt)}
        </span>
        {!c.draft && (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            title="Om inkorgen inte redan visat att du svarat"
            onClick={() =>
              start(async () => {
                const r = await markReplied({
                  companyId: c.companyId,
                  partnerId: c.partnerId,
                });
                if (!r.ok) toast.error(r.error);
                else toast.success("Uppföljningen är inlagd.");
              })
            }
          >
            <Reply /> Jag har svarat
          </Button>
        )}
      </div>
      {(c.summary || c.text) && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-1 ml-15 block w-[calc(100%-3.75rem)] text-left text-xs text-muted-foreground hover:text-foreground"
        >
          {c.summary && <span>{c.summary}</span>}
          {c.referral && (
            <span className="text-status-yellow">
              {" "}
              · Rätt person: {c.referral}
            </span>
          )}
          {c.text && (
            <span
              className={cn(
                "block whitespace-pre-line text-subtle",
                !open && "line-clamp-2",
              )}
            >
              “{c.text}”
            </span>
          )}
        </button>
      )}
      {c.draft && c.inbox && c.email && (
        <DraftBox c={{ ...c, draft: c.draft }} />
      )}
    </li>
  );
}

function WaitingRow({ c, now }: { c: ConversationItem; now: string }) {
  const [pending, start] = useTransition();
  const due = c.nextTaskDue && c.nextTaskDue <= now;
  return (
    <li className="flex items-center gap-3 px-4 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <Who c={c} />
        <div className="truncate text-xs text-muted-foreground">
          Du svarade {formatRelative(c.lastOutAt)}
          {c.nextTaskTitle && (
            <>
              {" · nästa: "}
              <span className={cn(due && "text-status-yellow")}>
                {c.nextTaskTitle.split(":")[0]}
              </span>
              {c.nextTaskDue && (
                <span className="font-mono tabular-nums">
                  {" "}
                  {formatDate(c.nextTaskDue)}
                </span>
              )}
            </>
          )}
        </div>
      </div>
      {due && c.nextTaskId && c.nextTaskType !== "call" && (
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await completeConversationStep(c.nextTaskId as string);
              if (!r.ok) toast.error(r.error);
            })
          }
        >
          <Check /> Gjort
        </Button>
      )}
      {due && c.nextTaskType === "call" && (
        <Link
          href="/ringpass"
          className="shrink-0 text-xs text-status-blue hover:underline"
        >
          I ringkön
        </Link>
      )}
    </li>
  );
}

/** Under "Behöver åtgärdas nu": Din tur, Väntar på svar och pausade (de bad dig höra av dig senare). */
export function Conversations({
  data,
  now,
}: {
  data: ConversationData;
  now: string;
}) {
  const { yourTurn, waiting, snoozed } = data;
  if (yourTurn.length + waiting.length + snoozed.length === 0) return null;
  return (
    <section
      id="konversationer"
      aria-label="Konversationer"
      className="scroll-mt-20 rounded-lg border border-border bg-surface"
    >
      {yourTurn.length > 0 && (
        <div>
          <div className="flex items-baseline gap-2 border-b border-border px-4 py-2.5">
            <h2 className="text-sm font-medium">Din tur</h2>
            <span className="text-xs text-subtle">
              de har svarat, du har inte svarat än
            </span>
          </div>
          <ul className="divide-y divide-border">
            {yourTurn.map((c) => (
              <YourTurnRow key={c.id} c={c} />
            ))}
          </ul>
        </div>
      )}
      {waiting.length > 0 && (
        <div className={cn(yourTurn.length > 0 && "border-t border-border")}>
          <div className="flex items-baseline gap-2 border-b border-border px-4 py-2.5">
            <h2 className="text-sm font-medium">Väntar på svar</h2>
            <span className="text-xs text-subtle">
              du har svarat, de är tysta
            </span>
          </div>
          <ul className="divide-y divide-border">
            {waiting.map((c) => (
              <WaitingRow key={c.id} c={c} now={now} />
            ))}
          </ul>
        </div>
      )}
      {snoozed.length > 0 && (
        <div
          className={cn(
            (yourTurn.length > 0 || waiting.length > 0) &&
              "border-t border-border",
          )}
        >
          <div className="px-4 pt-3 pb-1 text-xs text-muted-foreground">
            Hör av dig senare
          </div>
          <ul className="divide-y divide-border">
            {snoozed.map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-3 px-4 py-2 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <Who c={c} />
                  {c.summary && (
                    <div className="truncate text-xs text-muted-foreground">
                      {c.summary}
                    </div>
                  )}
                </div>
                {c.remindAt && (
                  <span className="shrink-0 font-mono text-xs text-status-blue tabular-nums">
                    {formatDate(c.remindAt + "T12:00:00Z")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink, PauseCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { completeTask } from "@/lib/actions/ringpass";
import { cn } from "@/lib/utils";

export type PauseReminder = { id: string; companyName: string; emails: string | null };

/** Smartlead-planen saknar API: bolag som svarat i telefon pausas för hand (beslut 2026-12-04). */
export function PauseReminders({ items, className }: { items: PauseReminder[]; className?: string }) {
  const [done, setDone] = useState<Set<string>>(() => new Set());
  const [, startTransition] = useTransition();
  const visible = items.filter((i) => !done.has(i.id));
  if (visible.length === 0) return null;

  function markDone(id: string) {
    setDone((d) => new Set(d).add(id));
    startTransition(async () => {
      const r = await completeTask(id);
      if (!r.ok) {
        setDone((d) => {
          const n = new Set(d);
          n.delete(id);
          return n;
        });
        toast.error(r.error);
      }
    });
  }

  return (
    <section
      aria-label="Pausa i Smartlead"
      className={cn("rounded-lg border border-status-yellow/40 bg-status-yellow/10", className)}
    >
      <header className="flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
        <PauseCircle className="size-4 text-status-yellow" />
        <span className="font-medium">Pausa i Smartlead</span>
        <span className="font-mono text-xs text-subtle">{visible.length}</span>
        <span className="text-xs text-muted-foreground">De svarade i telefon – stoppa de kalla mejlen.</span>
        <a
          href="https://app.smartlead.ai/app/master-inbox"
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          Öppna Smartlead <ExternalLink className="size-3" />
        </a>
      </header>
      <ul className="divide-y divide-status-yellow/20 border-t border-status-yellow/20">
        {visible.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-2 px-4 py-1.5 text-sm">
            <span className="font-medium">{i.companyName}</span>
            {i.emails && (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(i.emails ?? "");
                  toast.success("E-post kopierad – sök på den i Smartlead.");
                }}
                className="inline-flex min-w-0 items-center gap-1 truncate font-mono text-xs text-muted-foreground hover:text-foreground"
                title="Kopiera"
              >
                {i.emails} <Copy className="size-3 shrink-0" />
              </button>
            )}
            <Button size="sm" variant="outline" className="ml-auto h-7" onClick={() => markDone(i.id)}>
              <Check /> Pausad
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

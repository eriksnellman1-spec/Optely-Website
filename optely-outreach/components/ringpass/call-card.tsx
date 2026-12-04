"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, ChevronRight, Globe, MapPin, Phone, ScrollText, Users } from "lucide-react";

import { OfferBadge } from "@/components/offer/offer-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { Markdown, type ScriptEntry } from "./script-panel";

/** Det Erik behöver läsa före ett samtal: bolaget, kontakten och manuset för erbjudandet. */
export type CallCardData = {
  taskId: string;
  companyName: string;
  offer: "optely" | "sba" | null;
  label: string | null;
  contactName: string | null;
  firstName: string | null;
  role: string | null;
  phone: string | null;
  city: string | null;
  industry: string | null;
  employees: number | null;
  website: string | null;
  notes: string | null;
  description: string | null;
  previousCalls: number;
};

const hrefFor = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

/** Manuset för bolagets erbjudande (Optely eller SBA) med invändningar att fälla ut. */
export function ScriptBlock({
  scripts,
  offer,
  firstName,
  companyName,
  className,
}: {
  scripts: ScriptEntry[];
  offer: "optely" | "sba" | null;
  firstName: string | null;
  companyName: string;
  className?: string;
}) {
  const [openObjection, setOpenObjection] = useState<string | null>(null);
  const forOffer = scripts.filter((e) => e.offer === null || offer === null || e.offer === offer);
  const main = forOffer.filter((e) => e.kind === "script");
  const objections = forOffer.filter((e) => e.kind === "objection");
  const fill = (t: string) =>
    t
      .replaceAll("{{förnamn}}", firstName ?? "…")
      .replaceAll("{förnamn}", firstName ?? "…")
      .replaceAll("{{bolag}}", companyName)
      .replaceAll("{bolag}", companyName);
  return (
      <div className={cn("rounded-md border border-border p-3", className)}>
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-subtle uppercase">
          <ScrollText className="size-3.5" /> Manus
        </div>
        {main.length === 0 ? (
          <p className="text-sm text-subtle">
            Inget manus för det här erbjudandet än. Lägg till ett under{" "}
            <Link href="/scripts" className="underline underline-offset-2">
              Manus och sekvenser
            </Link>
            .
          </p>
        ) : (
          <div className="space-y-3">
            {main.map((s) => (
              <Markdown key={s.id} text={fill(s.content)} />
            ))}
          </div>
        )}
        {objections.length > 0 && (
          <ul className="mt-3 space-y-1">
            {objections.map((o) => {
              const isOpen = openObjection === o.id;
              return (
                <li key={o.id} className="rounded-md border border-border">
                  <button
                    type="button"
                    onClick={() => setOpenObjection(isOpen ? null : o.id)}
                    className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-sm"
                    aria-expanded={isOpen}
                  >
                    <ChevronRight className={cn("size-3.5 shrink-0 text-subtle transition-transform", isOpen && "rotate-90")} />
                    {o.title}
                  </button>
                  {isOpen && (
                    <div className="border-t border-border px-2.5 py-2">
                      <Markdown text={fill(o.content)} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
  );
}

/** Ringkortet: namn, kort bolagsinfo och manus på ett och samma kort. */
export function CallCard({ data, scripts, className }: { data: CallCardData; scripts: ScriptEntry[]; className?: string }) {
  const facts = [
    data.industry && { icon: Building2, text: data.industry },
    data.city && { icon: MapPin, text: data.city },
    data.employees != null && { icon: Users, text: `${data.employees} anställda` },
  ].filter(Boolean) as { icon: typeof Building2; text: string }[];

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", className)}>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="min-w-0 truncate text-base font-semibold">{data.companyName}</span>
          <OfferBadge offer={data.offer} className="ml-auto" />
        </div>
        <div className="text-sm text-muted-foreground">
          {data.contactName ?? "Ingen kontaktperson"}
          {data.role ? ` · ${data.role}` : ""}
        </div>
        {data.label && <div className="text-xs text-subtle">{data.label}</div>}
      </div>

      {data.phone ? (
        <Button asChild className="w-full">
          <a href={`tel:${data.phone.replace(/\s+/g, "")}`}>
            <Phone /> Ring <span className="font-mono tabular-nums">{data.phone}</span>
          </a>
        </Button>
      ) : (
        <p className="rounded-md border border-status-yellow/30 bg-status-yellow/10 px-3 py-2 text-sm">Telefonnummer saknas.</p>
      )}

      {(facts.length > 0 || data.website) && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {facts.map((f) => (
            <span key={f.text} className="inline-flex items-center gap-1">
              <f.icon className="size-3.5" /> {f.text}
            </span>
          ))}
          {data.website && (
            <a href={hrefFor(data.website)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
              <Globe className="size-3.5" /> {data.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
            </a>
          )}
          <span>{data.previousCalls === 0 ? "Aldrig ringd" : `Ringd ${data.previousCalls} gånger tidigare`}</span>
        </div>
      )}

      {data.description && <p className="rounded-md bg-surface-2 px-3 py-2 text-sm whitespace-pre-wrap">{data.description}</p>}
      {data.notes && <p className="line-clamp-3 text-xs text-muted-foreground">{data.notes}</p>}

      <ScriptBlock scripts={scripts} offer={data.offer} firstName={data.firstName} companyName={data.companyName} className="min-h-0 flex-1 overflow-y-auto" />
    </div>
  );
}

/** Rad i ringtiderna som öppnar ringkortet. */
export function CallCardButton({
  data,
  scripts,
  children,
}: {
  data: CallCardData;
  scripts: ScriptEntry[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-2 px-4 py-1.5 text-left text-sm hover:bg-surface-2">
        {children}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90dvh] flex-col gap-3 sm:max-w-md">
          <DialogTitle className="sr-only">{data.companyName}</DialogTitle>
          <DialogDescription className="sr-only">Ringkort med bolagsinfo och manus</DialogDescription>
          <CallCard data={data} scripts={scripts} className="min-h-0 flex-1" />
          <Button variant="outline" size="sm" asChild>
            <Link href={`/ringpass/pass?task=${data.taskId}`}>Öppna i ringpasset för att logga utfall</Link>
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

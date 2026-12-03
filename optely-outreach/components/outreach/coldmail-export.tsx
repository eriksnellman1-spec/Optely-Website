"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { OfferFilter } from "@/lib/offer";

/** Exporterar nya bolag som CSV för kall e-post. Formuläret laddar ner filen utan att lämna sidan. */
export function ColdmailExport({ offer }: { offer: OfferFilter }) {
  const [target, setTarget] = useState(offer === "all" ? "optely" : offer);
  const [limit, setLimit] = useState("100");

  return (
    <section aria-label="Exportera till kall e-post" className="rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-medium">Exportera till kall e-post</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Nya bolag med e-post blir en CSV som du laddar upp i Smartlead-kampanjen. De markeras som I sekvens, så att de
        inte samtidigt hamnar bland de kalla samtalen. Skickat, svar, studs och avregistrering kommer tillbaka hit av sig själv.
      </p>
      <form method="post" action="/api/export/coldmail" className="flex flex-wrap items-center gap-2">
        <select
          name="offer"
          aria-label="Erbjudande"
          value={target}
          onChange={(e) => setTarget(e.target.value as typeof target)}
          className="h-8 rounded-md border border-input bg-surface px-2 text-sm"
        >
          <option value="optely">Optely</option>
          <option value="sba">SBA</option>
        </select>
        <Input
          name="limit"
          type="number"
          min={1}
          max={1000}
          aria-label="Antal bolag"
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          className="w-24 text-right font-mono tabular-nums"
        />
        <span className="text-sm text-muted-foreground">bolag</span>
        <Button type="submit" size="sm">
          <Download /> Ladda ner CSV
        </Button>
      </form>
    </section>
  );
}

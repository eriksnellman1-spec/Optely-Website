"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download } from "lucide-react";

import { OfferBadge } from "@/components/offer/offer-badge";
import { Button } from "@/components/ui/button";
import type { Database } from "@/lib/supabase/types";

export type DormantRow = Pick<
  Database["public"]["Views"]["dormant_due"]["Row"],
  "company_id" | "name" | "offer" | "email" | "first_name" | "first_contact_at"
> & { month: string };

/**
 * Vilande: bolag som inte svarat på kall e-post. 3 månader efter sista mejlet (steg 3) hamnar de
 * här, och Erik laddar ner dem som CSV till Smartlead-kampanjen för vilande-mejlet när det passar.
 */
export function DormantList({ due, upcoming }: { due: DormantRow[]; upcoming: number }) {
  const router = useRouter();
  const counts = { optely: due.filter((r) => r.offer === "optely" && r.email).length, sba: due.filter((r) => r.offer === "sba" && r.email).length };
  const [target, setTarget] = useState<"optely" | "sba">(counts.optely === 0 && counts.sba > 0 ? "sba" : "optely");
  const noEmail = due.filter((r) => !r.email).length;

  return (
    <section aria-label="Vilande, dags att höra av sig" className="rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-medium">
        Vilande, dags att höra av sig <span className="font-mono text-xs text-subtle tabular-nums">{due.length}</span>
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Bolag som inte svarat på kall e-post, 3 månader efter sista mejlet. Ladda ner dem som CSV till Smartlead-kampanjen
        för vilande-mejlet. De som laddats ner försvinner ur listan. Kolumnen manad är månaden för första kontakten.
        {upcoming > 0 && ` ${upcoming} till blir aktuella inom 30 dagar.`}
      </p>

      {due.length > 0 && (
        <ul className="mb-3 max-h-64 divide-y divide-border overflow-y-auto rounded-md border border-border">
          {due.map((r) => (
            <li key={r.company_id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <Link href={`/contacts/${r.company_id}`} className="font-medium hover:underline">
                {r.name}
              </Link>
              <OfferBadge offer={r.offer} />
              <span className="text-xs text-muted-foreground">första kontakt i {r.month}</span>
              {!r.email && <span className="text-xs text-status-yellow">saknar e-post</span>}
            </li>
          ))}
        </ul>
      )}

      <form
        method="post"
        action="/api/export/dormant"
        className="flex flex-wrap items-center gap-2"
        onSubmit={() => setTimeout(() => router.refresh(), 2000)}
      >
        <select
          name="offer"
          aria-label="Erbjudande"
          value={target}
          onChange={(e) => setTarget(e.target.value as typeof target)}
          className="h-8 rounded-md border border-input bg-surface px-2 text-sm"
        >
          <option value="optely">Optely ({counts.optely})</option>
          <option value="sba">SBA ({counts.sba})</option>
        </select>
        <Button type="submit" size="sm" disabled={counts[target] === 0}>
          <Download /> Ladda ner CSV
        </Button>
        {noEmail > 0 && <span className="text-xs text-muted-foreground">{noEmail} utan e-post kommer inte med.</span>}
      </form>
    </section>
  );
}

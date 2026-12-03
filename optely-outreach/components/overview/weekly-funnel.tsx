import { OfferBadge } from "@/components/offer/offer-badge";
import { formatDate, isoWeek } from "@/lib/format";
import { per100 } from "@/lib/queries/stats";

export type FunnelRow = { week: string; contacted: number; replies: number; booked: number; won: number | null };

/** Kontaktade → svar → bokade möten → kunder, en rad per vecka (nyast först). */
export function WeeklyFunnel({
  title,
  badge,
  rows,
}: {
  title: string;
  badge?: "optely" | "sba";
  rows: FunnelRow[];
}) {
  const sum = rows.reduce(
    (s, r) => ({
      contacted: s.contacted + r.contacted,
      replies: s.replies + r.replies,
      booked: s.booked + r.booked,
      won: r.won === null || s.won === null ? null : s.won + r.won,
    }),
    { contacted: 0, replies: 0, booked: 0, won: 0 as number | null },
  );

  return (
    <section aria-label={title} className="rounded-lg border border-border bg-surface">
      <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        {badge ? <OfferBadge offer={badge} /> : null}
        <h2 className="text-sm font-medium">{title}</h2>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[460px] text-sm">
          <thead>
            <tr className="h-8 border-b border-border text-left text-[11px] tracking-wide text-subtle uppercase">
              <th className="px-4 font-medium">Vecka</th>
              <th className="px-3 text-right font-medium">Kontaktade</th>
              <th className="px-3 text-right font-medium">Svar</th>
              <th className="px-3 text-right font-medium">Bokade</th>
              <th className="px-3 text-right font-medium">Kunder</th>
              <th className="px-4 text-right font-medium">Möten / 100</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.week} className="h-9 border-b border-border last:border-0">
                <td className="px-4">
                  <span className="font-mono tabular-nums">v. {isoWeek(r.week)}</span>
                  <span className="ml-2 text-xs text-subtle">{i === 0 ? "denna vecka" : formatDate(r.week + "T12:00:00Z")}</span>
                </td>
                <td className="px-3 text-right font-mono tabular-nums">{r.contacted}</td>
                <td className="px-3 text-right font-mono tabular-nums">{r.replies}</td>
                <td className="px-3 text-right font-mono tabular-nums">{r.booked}</td>
                <td className="px-3 text-right font-mono tabular-nums">{r.won ?? "–"}</td>
                <td className="px-4 text-right font-mono tabular-nums">{per100(r.booked, r.contacted)}</td>
              </tr>
            ))}
            <tr className="h-9 bg-surface-2/60 font-medium">
              <td className="px-4">{rows.length} veckor</td>
              <td className="px-3 text-right font-mono tabular-nums">{sum.contacted}</td>
              <td className="px-3 text-right font-mono tabular-nums">{sum.replies}</td>
              <td className="px-3 text-right font-mono tabular-nums">{sum.booked}</td>
              <td className="px-3 text-right font-mono tabular-nums">{sum.won ?? "–"}</td>
              <td className="px-4 text-right font-mono tabular-nums">{per100(sum.booked, sum.contacted)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

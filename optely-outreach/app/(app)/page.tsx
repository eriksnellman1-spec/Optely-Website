import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";

import { OfferBadge } from "@/components/offer/offer-badge";
import { ActionNow } from "@/components/overview/action-now";
import { PartnerEmails } from "@/components/overview/partner-emails";
import { WeeklyFunnel } from "@/components/overview/weekly-funnel";
import { TodoPanel } from "@/components/ringpass/todo-panel";
import { TodayFollowups } from "@/components/today/followups";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { formatDate, isoWeek, startOfTomorrowHelsinki } from "@/lib/format";
import { OFFER_LABEL, offersFor } from "@/lib/offer";
import { getOfferFilter } from "@/lib/offer-server";
import { loadActionCounts, loadPartnerWeeks } from "@/lib/queries/dashboard";
import { loadFollowups } from "@/lib/queries/followups";
import { loadPartnerEmails } from "@/lib/queries/partner-emails";
import { CHANNEL_NAME, loadWeeklyStats, per100 } from "@/lib/queries/stats";
import { loadTodo } from "@/lib/queries/todo";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Översikt" };

export default async function OverviewPage({ searchParams }: PageProps<"/">) {
  const filter = await getOfferFilter(searchParams);
  const supabase = await createClient();
  const tomorrow = startOfTomorrowHelsinki();
  const stats = await loadWeeklyStats(supabase, filter, 4);
  const [thisWeek, lastWeek] = stats.weeks;
  const withPartners = filter !== "sba";
  const [actions, followups, todo, partnerEmails, partnerWeeks] = await Promise.all([
    loadActionCounts(supabase, tomorrow, filter),
    loadFollowups(supabase, tomorrow, filter),
    loadTodo(supabase, tomorrow, filter),
    withPartners ? loadPartnerEmails(supabase, thisWeek, lastWeek) : Promise.resolve(null),
    withPartners ? loadPartnerWeeks(supabase, stats.weeks) : Promise.resolve(null),
  ]);
  const offers = offersFor(filter);
  const hasData = stats.rows.length > 0 || Boolean(partnerWeeks?.some((w) => w.contacted || w.replies || w.booked));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Översikt"
        description={
          <>
            Vecka <span className="font-mono">{isoWeek(thisWeek)}</span> (från {formatDate(thisWeek)}) ·{" "}
            {OFFER_LABEL[filter] === "Alla" ? "Optely och SBA" : OFFER_LABEL[filter]} · det som behöver göras överst, siffrorna under
          </>
        }
      />

      <ActionNow data={actions} />

      <div id="svar" className="scroll-mt-20 space-y-5">
        <TodayFollowups data={followups} />
        <TodoPanel data={todo} />
      </div>

      <h2 className="pt-2 text-sm font-medium text-muted-foreground">Statistik vecka för vecka</h2>

      {!hasData ? (
        <EmptyState
          icon={BarChart3}
          title="Inga siffror än"
          description="Siffrorna räknas fram ur samtal, mejl, LinkedIn och möten. Ring eller logga en kontakt så syns veckan här."
        />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            {offers.map((o) => (
              <WeeklyFunnel
                key={o}
                title={`${OFFER_LABEL[o]} · alla kanaler`}
                badge={o}
                rows={stats.weeks.map((w) => {
                  const r = stats.get(w, o, "alla");
                  return { week: w, contacted: r.contacted, replies: r.replies, booked: r.booked, won: r.won };
                })}
              />
            ))}
            {partnerWeeks && (
              <WeeklyFunnel
                title="Partner · mejlade byråer"
                rows={partnerWeeks.map((w) => ({ ...w, won: null }))}
              />
            )}
          </div>

          <section aria-label="Bokade per 100" className="rounded-lg border border-border bg-surface">
            <header className="border-b border-border px-4 py-2.5">
              <h2 className="text-sm font-medium">Bokade möten per 100 kontaktade</h2>
              <p className="text-xs text-muted-foreground">Per erbjudande och kanal. Mötet räknas på kanalen som bokade det.</p>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="h-8 border-b border-border text-left text-[11px] tracking-wide text-subtle uppercase">
                    <th className="px-4 font-medium">Kanal</th>
                    <th className="px-3 text-right font-medium">Denna vecka</th>
                    <th className="px-3 text-right font-medium">Förra veckan</th>
                    <th className="px-4 text-right font-medium">4 veckor</th>
                  </tr>
                </thead>
                {offers.map((o) => (
                  <tbody key={o} className="border-b border-border last:border-0">
                    <tr>
                      <td colSpan={4} className="px-4 pt-3 pb-1">
                        <OfferBadge offer={o} />
                      </td>
                    </tr>
                    {stats.channelsFor(o).map((ch) => {
                      const a = stats.get(thisWeek, o, ch);
                      const b = stats.get(lastWeek, o, ch);
                      const all = stats.weeks.map((w) => stats.get(w, o, ch));
                      const sumC = all.reduce((s, r) => s + r.contacted, 0);
                      const sumB = all.reduce((s, r) => s + r.booked, 0);
                      return (
                        <tr key={ch} className={cn("h-9", ch === "alla" && "font-medium")}>
                          <td className="px-4">{CHANNEL_NAME[ch] ?? ch}</td>
                          <td className="px-3 text-right font-mono tabular-nums">
                            {per100(a.booked, a.contacted)}
                            <span className="ml-2 text-xs text-subtle">
                              {a.booked}/{a.contacted}
                            </span>
                          </td>
                          <td className="px-3 text-right font-mono tabular-nums">
                            {per100(b.booked, b.contacted)}
                            <span className="ml-2 text-xs text-subtle">
                              {b.booked}/{b.contacted}
                            </span>
                          </td>
                          <td className="px-4 text-right font-mono tabular-nums">
                            {per100(sumB, sumC)}
                            <span className="ml-2 text-xs text-subtle">
                              {sumB}/{sumC}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                ))}
              </table>
            </div>
          </section>
        </>
      )}

      {partnerEmails && <PartnerEmails data={partnerEmails} />}
    </div>
  );
}

import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";

import { ActionNow } from "@/components/overview/action-now";
import { MetricsDashboard } from "@/components/overview/metrics/dashboard";
import { PartnerEmails } from "@/components/overview/partner-emails";
import { TodoPanel } from "@/components/ringpass/todo-panel";
import { TodayFollowups } from "@/components/today/followups";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { addDaysIso, formatDate, isoWeek, startOfTomorrowHelsinki, weekStartHelsinki } from "@/lib/format";
import { OFFER_LABEL } from "@/lib/offer";
import { getOfferFilter } from "@/lib/offer-server";
import { loadActionCounts } from "@/lib/queries/dashboard";
import { loadOverviewMetrics } from "@/lib/queries/overview-metrics";
import { loadFollowups } from "@/lib/queries/followups";
import { loadPartnerEmails } from "@/lib/queries/partner-emails";
import { loadTodo } from "@/lib/queries/todo";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Översikt" };

export default async function OverviewPage({ searchParams }: PageProps<"/">) {
  const filter = await getOfferFilter(searchParams);
  const supabase = await createClient();
  const tomorrow = startOfTomorrowHelsinki();
  const thisWeek = weekStartHelsinki();
  const lastWeek = addDaysIso(thisWeek, -7);
  const withPartners = filter !== "sba";
  const [actions, followups, todo, partnerEmails, metrics] = await Promise.all([
    loadActionCounts(supabase, tomorrow, filter),
    loadFollowups(supabase, tomorrow, filter),
    loadTodo(supabase, tomorrow, filter),
    withPartners ? loadPartnerEmails(supabase, thisWeek, lastWeek) : Promise.resolve(null),
    loadOverviewMetrics(supabase, filter, 8),
  ]);
  const hasData = metrics.funnel.length > 0 || metrics.call_heat.length > 0 || metrics.email_steps.length > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Översikt"
        description={
          <>
            Vecka <span className="font-mono">{isoWeek(thisWeek)}</span> (från {formatDate(thisWeek)}) ·{" "}
            {OFFER_LABEL[filter] === "Alla" ? "Optely och SBA" : OFFER_LABEL[filter]} · det som behöver göras överst, nyckeltalen under
          </>
        }
      />

      <ActionNow data={actions} />

      <div id="svar" className="scroll-mt-20 space-y-5">
        <TodayFollowups data={followups} />
        <TodoPanel data={todo} />
      </div>

      <div className="flex items-baseline justify-between gap-2 pt-2">
        <h2 className="text-sm font-medium">Nyckeltal</h2>
        <span className="text-xs text-subtle">senaste {metrics.weeks} veckorna</span>
      </div>

      {!hasData ? (
        <EmptyState
          icon={BarChart3}
          title="Inga siffror än"
          description="Nyckeltalen räknas fram ur samtal, mejl, LinkedIn och möten. Ring eller logga en kontakt så syns de här."
        />
      ) : (
        <MetricsDashboard m={metrics} />
      )}

      {partnerEmails && <PartnerEmails data={partnerEmails} />}
    </div>
  );
}

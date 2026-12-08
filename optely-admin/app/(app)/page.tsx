import type { Metadata } from "next";
import Link from "next/link";
import { ChartNoAxesCombined, Plus } from "lucide-react";

import { BarChart, LineChart } from "@/components/charts";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Kpi, toneOf } from "@/components/ui/kpi";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { Table, Td, Th } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { deleteMonth, saveMonth } from "@/lib/actions/economy";
import { loadEconomy } from "@/lib/data";
import { formatEur, formatNumber, formatPct, formatSignedEur, monthLabel, monthShort, thisMonth } from "@/lib/format";
import { economyKpis } from "@/lib/metrics";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Ekonomi" };

const fmtInput = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

export default async function EconomyPage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const db = await createClient();
  const { series } = await loadEconomy(db);

  const selected = typeof sp.m === "string" ? sp.m : null;
  const k = economyKpis(series, selected);
  const editMonth = typeof sp.edit === "string" ? sp.edit : null;
  const editing = editMonth ? (series.find((r) => r.month === editMonth) ?? null) : null;
  const showForm = Boolean(editMonth) || sp.ny === "1" || series.length === 0;
  const formMonth = editMonth ?? thisMonth();

  const recent = series.slice(-12);
  const labels = recent.map((r) => monthShort(r.month));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ekonomi"
        description={k ? `Nyckeltal för ${monthLabel(k.month)}` : "Optelys omsättning, kostnader och resultat per månad"}
        actions={
          <>
            {series.length > 0 && (
              <form className="flex items-center gap-2">
                <select
                  name="m"
                  defaultValue={k?.month}
                  aria-label="Välj månad"
                  className="h-8 rounded-md border border-input bg-surface px-2 text-sm"
                >
                  {[...series].reverse().map((r) => (
                    <option key={r.month} value={r.month}>
                      {monthLabel(r.month)}
                    </option>
                  ))}
                </select>
                <Button type="submit" variant="outline">Visa</Button>
              </form>
            )}
            <Button asChild>
              <Link href={`/?ny=1#manad`}>
                <Plus /> Ny månad
              </Link>
            </Button>
          </>
        }
      />

      {!k ? (
        <EmptyState
          icon={ChartNoAxesCombined}
          title="Ingen månadsdata ännu"
          description="Fyll i den första månaden nedan, eller importera datan från gamla PHP-panelen under Integrationer."
          action={
            <Button asChild variant="outline">
              <Link href="/integrationer#import">Importera</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Omsättning" value={formatEur(k.revenue)} sub={k.revenueChange !== null ? `${formatPct(k.revenueChange)} mot förra månaden` : "ingen jämförelse"} tone={toneOf(k.revenueChange)} />
            <Kpi label="Resultat" value={formatSignedEur(k.net)} sub={k.margin !== null ? `marginal ${formatPct(k.margin, false)}` : "–"} tone={toneOf(k.net)} />
            <Kpi label="MRR" value={formatEur(k.mrr)} sub={`ARR ${formatEur(k.arr)}`} />
            <Kpi label="Kostnader" value={formatEur(k.costs)} sub={`engångsintäkter ${formatEur(k.oneOff)}`} />
            <Kpi label="Kunder" value={k.customers} sub={k.customersDelta !== null ? `${k.customersDelta > 0 ? "+" : ""}${k.customersDelta} mot förra månaden` : "–"} tone={toneOf(k.customersDelta)} />
            <Kpi label="Timpris" value={k.hourlyRate !== null ? formatEur(k.hourlyRate) : "–"} sub={`${formatNumber(k.hours)} h · i år ${k.ytdHourlyRate !== null ? formatEur(k.ytdHourlyRate) : "–"}/h`} />
            <Kpi label="I år" value={formatEur(k.ytdRevenue)} sub={`resultat ${formatSignedEur(k.ytdNet)}`} tone={toneOf(k.ytdNet)} />
            <Kpi label="Totalt sedan start" value={formatEur(k.cumRevenue)} sub={`resultat ${formatSignedEur(k.cumNet)}`} tone={toneOf(k.cumNet)} />
          </div>

          <div className="grid gap-3 text-xs text-muted-foreground sm:grid-cols-3">
            <div>Snitt 3 mån: <span className="font-mono text-foreground tabular-nums">{formatEur(k.avg3Revenue)}</span></div>
            <div>Leads: <span className="font-mono text-foreground tabular-nums">{k.leads}</span> · intäkt/kund: <span className="font-mono text-foreground tabular-nums">{k.arpc !== null ? formatEur(k.arpc) : "–"}</span></div>
            <div>
              Betalda fakturor: <span className="font-mono text-foreground tabular-nums">{formatEur(k.paidInvoices)}</span>
              {Math.abs(k.paidInvoices - k.revenue) >= 1 && k.paidInvoices > 0 && <span className="text-status-yellow"> (skiljer från omsättningen)</span>}
            </div>
          </div>
          {k.note && <p className="rounded-md bg-surface-2 px-3 py-2 text-sm text-muted-foreground">{k.note}</p>}

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Omsättning och kostnader" description="Senaste 12 månaderna">
              <BarChart
                title="Omsättning och kostnader per månad"
                labels={labels}
                series={[
                  { label: "Omsättning", color: "var(--brand)", values: recent.map((r) => r.revenue) },
                  { label: "Kostnader", color: "#9ca3af", values: recent.map((r) => r.costs) },
                ]}
              />
            </Section>
            <Section title="Kumulativt" description="Omsättning och resultat sedan start">
              <LineChart
                title="Kumulativ omsättning och resultat"
                labels={labels}
                series={[
                  { label: "Omsättning", color: "var(--brand)", values: recent.map((r) => r.cum_revenue) },
                  { label: "Resultat", color: "var(--status-blue)", values: recent.map((r) => r.cum_net) },
                ]}
              />
            </Section>
          </div>

          <Section id="manader" title="Alla månader" flush>
            <Table>
              <thead>
                <tr>
                  <Th>Månad</Th>
                  <Th num>Omsättning</Th>
                  <Th num>MRR</Th>
                  <Th num>Kostnader</Th>
                  <Th num>Resultat</Th>
                  <Th num>Kunder</Th>
                  <Th num>Leads</Th>
                  <Th num>Timmar</Th>
                  <Th num>Kumulativt</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {[...series].reverse().map((r) => (
                  <tr key={r.month} className={r.month === k.month ? "bg-surface-2/60" : ""}>
                    <Td>
                      <Link href={`/?m=${r.month}`} className="hover:underline">{monthLabel(r.month)}</Link>
                    </Td>
                    <Td num>{formatEur(r.revenue)}</Td>
                    <Td num>{formatEur(r.mrr)}</Td>
                    <Td num>{formatEur(r.costs)}</Td>
                    <Td num className={r.net < 0 ? "text-status-red" : ""}>{formatSignedEur(r.net)}</Td>
                    <Td num>{r.customers}</Td>
                    <Td num>{r.leads}</Td>
                    <Td num>{formatNumber(r.hours)}</Td>
                    <Td num>{formatEur(r.cum_revenue)}</Td>
                    <Td className="text-right">
                      <Link href={`/?edit=${r.month}#manad`} className="text-xs text-muted-foreground hover:text-foreground">Redigera</Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Section>
        </>
      )}

      {showForm && (
        <Section
          id="manad"
          title={editing ? `Redigera ${monthLabel(editing.month)}` : "Lägg till eller uppdatera månad"}
          description="Finns månaden redan skrivs den över. Belopp i euro, decimaler med komma."
        >
          <form action={saveMonth} className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Field label="Månad" name="month" type="month" required defaultValue={formMonth} />
              <Field label="Omsättning" name="revenue" inputMode="decimal" defaultValue={fmtInput(editing?.revenue)} />
              <Field label="MRR" name="mrr" inputMode="decimal" defaultValue={fmtInput(editing?.mrr)} />
              <Field label="Engångsintäkter" name="one_off" inputMode="decimal" defaultValue={fmtInput(editing?.one_off)} />
              <Field label="Kostnader" name="costs" inputMode="decimal" defaultValue={fmtInput(editing?.costs)} />
              <Field label="Kunder" name="customers" inputMode="numeric" defaultValue={fmtInput(editing?.customers)} />
              <Field label="Leads" name="leads" inputMode="numeric" defaultValue={fmtInput(editing?.leads)} />
              <Field label="Timmar" name="hours" inputMode="decimal" defaultValue={fmtInput(editing?.hours)} />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Fast kumulativ omsättning" name="cum_revenue_override" inputMode="decimal" hint="Valfritt. Ersätter summan från och med månaden." defaultValue={fmtInput(editing?.cum_revenue_override)} />
              <Field label="Fast kumulativt resultat" name="cum_net_override" inputMode="decimal" hint="Valfritt." defaultValue={fmtInput(editing?.cum_net_override)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-note">Anteckning</Label>
              <Textarea id="f-note" name="note" rows={2} defaultValue={editing?.note ?? ""} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Spara månad</Button>
              {(editMonth || sp.ny === "1") && (
                <Button asChild variant="outline">
                  <Link href="/">Avbryt</Link>
                </Button>
              )}
            </div>
          </form>
          {editing && (
            <form action={deleteMonth} className="mt-4 border-t border-border pt-4">
              <input type="hidden" name="month" value={editing.month} />
              <ConfirmButton variant="outline" size="sm" className="text-status-red" message={`Radera ${monthLabel(editing.month)}?`}>
                Radera månaden
              </ConfirmButton>
            </form>
          )}
        </Section>
      )}
    </div>
  );
}

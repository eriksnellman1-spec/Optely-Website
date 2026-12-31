import type { Metadata } from "next";
import Link from "next/link";
import { PiggyBank, Plus } from "lucide-react";

import { LineChart, ShareBars } from "@/components/charts";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, SelectField } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kpi, toneOf } from "@/components/ui/kpi";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { Table, Td, Th } from "@/components/ui/table";
import { deleteHolding, deleteInvestMonth, logMonth, saveHolding, updateValues } from "@/lib/actions/investments";
import { loadHoldings, loadInvestMonths } from "@/lib/data";
import { formatDate, formatEur, formatPct, formatSignedEur, monthLabel, monthShort, thisMonth } from "@/lib/format";
import { HOLDING_TYPES, changePct, type HoldingRow } from "@/lib/metrics";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Investeringar" };

const TYPE_COLORS: Record<string, string> = { Aktie: "var(--brand)", Fond: "var(--status-blue)", Fastighet: "#a16207" };
const TYPE_PLURAL: Record<string, string> = { Aktie: "Aktier", Fond: "Fonder", Fastighet: "Fastigheter" };
const fmtInput = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

export default async function InvestmentsPage({ searchParams }: PageProps<"/investeringar">) {
  const sp = await searchParams;
  const db = await createClient();
  const [holdings, months] = await Promise.all([loadHoldings(db), loadInvestMonths(db)]);

  const total = holdings.reduce((s, h) => s + Number(h.value), 0);
  const byType = Object.fromEntries(
    HOLDING_TYPES.map((t) => [t, holdings.filter((h) => h.type === t).reduce((s, h) => s + Number(h.value), 0)]),
  );
  const last = months.at(-1) ?? null;
  const prev = months.length > 1 ? months[months.length - 2] : null;
  const loggedDelta = last && prev ? Number(last.total) - Number(prev.total) : null;
  const inSync = !last || Math.abs(Number(last.total) - total) < 0.5;
  const history = months.slice(-24);

  const editId = typeof sp.edit === "string" ? Number(sp.edit) : 0;
  const editing: HoldingRow | null = editId ? (holdings.find((h) => h.id === editId) ?? null) : null;
  const showForm = Boolean(editing) || sp.ny === "1" || holdings.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investeringar"
        description="Värdet på hela portföljen. Detaljerna finns i Nordnet."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="#uppdatera">Uppdatera värden</Link>
            </Button>
            <Button asChild>
              <Link href="/investeringar?ny=1#innehav">
                <Plus /> Nytt innehav
              </Link>
            </Button>
          </>
        }
      />

      {!inSync && last && (
        <div className="rounded-md border border-status-blue/30 bg-status-blue/10 px-3 py-2 text-sm text-status-blue">
          Värdet i dag ({formatEur(total)}) skiljer sig från senast loggade månad ({formatEur(Number(last.total))},{" "}
          {monthLabel(last.month)}). <Link href="#uppdatera" className="underline">Logga månaden</Link> för att hålla historiken uppdaterad.
        </div>
      )}

      {holdings.length === 0 ? (
        <EmptyState icon={PiggyBank} title="Inga innehav ännu" description="Lägg till ett innehav nedan." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Totalt värde" value={formatEur(total)} sub={`${holdings.length} innehav`} className="col-span-2" />
            <Kpi
              label="Senaste månaden"
              value={loggedDelta !== null ? formatSignedEur(loggedDelta) : "–"}
              sub={last && prev ? `${monthLabel(last.month)} · ${formatPct(changePct(Number(last.total), Number(prev.total)))}` : "Logga två månader"}
              tone={toneOf(loggedDelta)}
            />
            <Kpi label="Senast loggat" value={last ? formatEur(Number(last.total)) : "–"} sub={last ? monthLabel(last.month) : undefined} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Section title="Portföljvärde" description="Loggade månader" className="lg:col-span-2">
              {history.length >= 2 ? (
                <LineChart
                  title="Portföljvärde per månad"
                  labels={history.map((m) => monthShort(m.month))}
                  series={[{ label: "Totalt", color: "var(--brand)", values: history.map((m) => Number(m.total)) }]}
                />
              ) : (
                <p className="text-sm text-muted-foreground">Logga minst två månader för att se kurvan.</p>
              )}
            </Section>
            <Section title="Fördelning">
              <ShareBars
                items={HOLDING_TYPES.filter((t) => byType[t] > 0).map((t) => ({ label: TYPE_PLURAL[t], value: byType[t], color: TYPE_COLORS[t] }))}
              />
            </Section>
          </div>

          <Section title="Innehav" flush>
            <Table>
              <thead>
                <tr>
                  <Th>Namn</Th>
                  <Th>Typ</Th>
                  <Th num>Värde</Th>
                  <Th num>Andel</Th>
                  <Th>Uppdaterad</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => (
                  <tr key={h.id}>
                    <Td className="max-w-[260px] truncate">{h.name}</Td>
                    <Td className="text-muted-foreground">{h.type}</Td>
                    <Td num>{formatEur(Number(h.value), 2)}</Td>
                    <Td num className="text-muted-foreground">{total > 0 ? formatPct((Number(h.value) / total) * 100) : "–"}</Td>
                    <Td className="text-muted-foreground">{formatDate(h.updated)}</Td>
                    <Td className="text-right">
                      <Link href={`/investeringar?edit=${h.id}#innehav`} className="text-xs text-muted-foreground hover:text-foreground">Redigera</Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-medium">
                  <Td>Totalt</Td>
                  <Td />
                  <Td num>{formatEur(total, 2)}</Td>
                  <Td num />
                  <Td />
                  <Td />
                </tr>
              </tfoot>
            </Table>
          </Section>

          <Section id="uppdatera" title="Uppdatera värden" description="Skriv in värdet från Nordnet (eller din egen uppskattning). Tomma fält lämnas orörda.">
            <form action={updateValues} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {holdings.map((h) => (
                  <Field key={h.id} label={h.name} name={`value_${h.id}`} inputMode="decimal" placeholder={fmtInput(Number(h.value))} />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="also_log" defaultChecked className="size-4 accent-[var(--brand)]" />
                  Logga också totalvärdet för
                </label>
                <Input type="month" name="log_month" defaultValue={thisMonth()} className="w-40" aria-label="Månad att logga" />
                <Button type="submit">Spara värden</Button>
              </div>
            </form>
          </Section>
        </>
      )}

      {showForm && (
        <Section id="innehav" title={editing ? `Redigera ${editing.name}` : "Nytt innehav"}>
          <form action={saveHolding} className="space-y-4">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Field label="Namn" name="name" required defaultValue={editing?.name ?? ""} className="col-span-2" />
              <SelectField label="Typ" name="type" defaultValue={editing?.type ?? "Fond"} options={HOLDING_TYPES.map((t) => ({ value: t, label: t }))} />
              <Field label="Värde (€)" name="value" inputMode="decimal" defaultValue={fmtInput(editing ? Number(editing.value) : null)} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Spara innehav</Button>
              {(editing || sp.ny === "1") && (
                <Button asChild variant="outline">
                  <Link href="/investeringar">Avbryt</Link>
                </Button>
              )}
            </div>
          </form>
          {editing && (
            <form action={deleteHolding} className="mt-4 border-t border-border pt-4">
              <input type="hidden" name="id" value={editing.id} />
              <ConfirmButton variant="outline" size="sm" className="text-status-red" message={`Radera ${editing.name}?`}>
                Radera innehavet
              </ConfirmButton>
            </form>
          )}
        </Section>
      )}

      <Section id="historik" title="Historik" description="Totalvärdet per månad." flush>
        <form action={logMonth} className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <Field label="Månad" name="month" type="month" required defaultValue={thisMonth()} className="w-40" />
          <Field label="Totalvärde (valfritt)" name="total" inputMode="decimal" placeholder={fmtInput(Math.round(total * 100) / 100)} className="w-48" />
          <Button type="submit">Logga månaden</Button>
        </form>
        {months.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Inga loggade månader ännu.</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Månad</Th>
                <Th num>Totalt</Th>
                <Th num>Förändring</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {[...months].reverse().map((m, i, arr) => {
                const before = arr[i + 1];
                const delta = before ? Number(m.total) - Number(before.total) : null;
                return (
                  <tr key={m.month}>
                    <Td>{monthLabel(m.month)}</Td>
                    <Td num>{formatEur(Number(m.total))}</Td>
                    <Td num className={delta !== null && delta < 0 ? "text-status-red" : ""}>{delta !== null ? formatSignedEur(delta) : "–"}</Td>
                    <Td className="text-right">
                      <form action={deleteInvestMonth}>
                        <input type="hidden" name="month" value={m.month} />
                        <ConfirmButton variant="ghost" size="sm" className="text-muted-foreground" message={`Radera ${monthLabel(m.month)}?`}>
                          Radera
                        </ConfirmButton>
                      </form>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { PiggyBank, Plus } from "lucide-react";

import { LineChart, ShareBars } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, SelectField } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kpi, toneOf } from "@/components/ui/kpi";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { Table, Td, Th } from "@/components/ui/table";
import {
  deleteHolding,
  deleteInvestMonth,
  deleteTransaction,
  logMonth,
  saveHolding,
  saveTransaction,
  updateValues,
} from "@/lib/actions/investments";
import { loadPortfolio } from "@/lib/data";
import {
  formatDate,
  formatEur,
  formatNumber,
  formatPct,
  formatSignedEur,
  monthLabel,
  monthShort,
  thisMonth,
  today,
} from "@/lib/format";
import { HOLDING_TYPES, TX_TYPES, type HoldingRow } from "@/lib/metrics";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Investeringar" };

const TYPE_COLORS: Record<string, string> = { Aktie: "var(--brand)", Fond: "var(--status-blue)", Fastighet: "#a16207" };
const TYPE_PLURAL: Record<string, string> = { Aktie: "Aktier", Fond: "Fonder", Fastighet: "Fastigheter" };
const fmtInput = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

export default async function InvestmentsPage({ searchParams }: PageProps<"/investeringar">) {
  const sp = await searchParams;
  const db = await createClient();
  const { portfolio: p, transactions, holdings } = await loadPortfolio(db);

  const typeFilter = typeof sp.typ === "string" && (HOLDING_TYPES as readonly string[]).includes(sp.typ) ? sp.typ : "Alla";
  const rows = p.holdings.filter((h) => typeFilter === "Alla" || h.type === typeFilter);
  const txFilter = typeof sp.tx === "string" && (TX_TYPES as readonly string[]).includes(sp.tx) ? sp.tx : "Alla";
  const txRows = transactions.filter((t) => txFilter === "Alla" || t.type === txFilter);
  const names = Object.fromEntries(holdings.map((h) => [h.id, h.name]));

  const editId = typeof sp.edit === "string" ? Number(sp.edit) : 0;
  const editing: HoldingRow | null = editId ? (holdings.find((h) => h.id === editId) ?? null) : null;
  const showForm = Boolean(editing) || sp.ny === "1" || holdings.length === 0;
  const yearsLabel = p.portfolioMonths >= 12 ? `${formatNumber(p.years, 1)} år` : `${p.portfolioMonths} mån`;
  const history = p.months.slice(-24);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investeringar"
        description={p.account ? "Avkastning räknas mot nettoinsättningar på kontot" : "Innehav, avkastning och portföljhistorik"}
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

      {!p.lastInSync && p.lastLogged && (
        <div className="rounded-md border border-status-blue/30 bg-status-blue/10 px-3 py-2 text-sm text-status-blue">
          Innehavens värde ({formatEur(p.total)}) skiljer sig från senast loggade månad ({formatEur(p.lastLogged.total)},{" "}
          {monthLabel(p.lastLogged.month)}). <Link href="#historik" className="underline">Logga månaden</Link> för att hålla
          historiken uppdaterad.
        </div>
      )}

      {holdings.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="Inga innehav ännu"
          description="Lägg till ett innehav nedan eller importera datan från gamla PHP-panelen under Integrationer."
          action={
            <Button asChild variant="outline">
              <Link href="/integrationer#import">Importera</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Totalt värde" value={formatEur(p.total)} sub={p.illiquid > 0 ? `varav onoterat ${formatEur(p.illiquid)}` : `${holdings.length} innehav`} />
            <Kpi label="Avkastning" value={formatSignedEur(p.unrealized)} sub={`${formatPct(p.returnPct)} på ${formatEur(p.invested)}`} tone={toneOf(p.unrealized)} />
            <Kpi label="Årlig avkastning" value={p.cagr !== null ? formatPct(p.cagr) : "–"} sub={p.account ? `IRR · ${yearsLabel}` : `CAGR · ${yearsLabel}`} tone={toneOf(p.cagr)} />
            <Kpi label="Sparande per månad" value={formatEur(p.monthlySaving)} sub={`prognos 12 mån ${formatEur(p.forecast12)}`} />
          </div>
          {p.account && (
            <div className="grid gap-3 text-xs text-muted-foreground sm:grid-cols-4">
              <div>Insatt netto: <span className="font-mono text-foreground tabular-nums">{formatEur(p.tx.netDeposits, 2)}</span></div>
              <div>Insättningar: <span className="font-mono text-foreground tabular-nums">{p.tx.depositCount} st</span></div>
              <div>Kontanter: <span className="font-mono text-foreground tabular-nums">{formatEur(p.cash, 2)}</span></div>
              <div>Utdelningar: <span className="font-mono text-foreground tabular-nums">{formatEur(p.tx.dividends, 2)}</span></div>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <Section title="Portföljvärde" description="Loggade månader" className="lg:col-span-2">
              {history.length >= 2 ? (
                <LineChart
                  title="Portföljvärde per månad"
                  labels={history.map((m) => monthShort(m.month))}
                  series={[{ label: "Totalt", color: "var(--brand)", values: history.map((m) => Number(m.total)) }]}
                />
              ) : (
                <p className="text-sm text-muted-foreground">Logga minst två månader under Historik för att se kurvan.</p>
              )}
            </Section>
            <Section title="Fördelning">
              <ShareBars
                items={HOLDING_TYPES.filter((t) => (p.byType[t] ?? 0) > 0).map((t) => ({ label: TYPE_PLURAL[t], value: p.byType[t], color: TYPE_COLORS[t] }))}
              />
              <dl className="mt-4 space-y-1.5 text-xs">
                {p.best && <Row label="Bäst" value={`${p.best.name} ${formatPct(p.best.returnPct)}`} />}
                {p.worst && p.worst !== p.best && <Row label="Sämst" value={`${p.worst.name} ${formatPct(p.worst.returnPct)}`} />}
                <Row label="På plus" value={`${p.winners} av ${p.liquidCount}`} />
                {p.loggedDelta !== null && <Row label="Senaste månaden" value={`${formatSignedEur(p.loggedDelta)} (${formatPct(p.loggedPct)})`} />}
              </dl>
            </Section>
          </div>

          <Section
            title="Innehav"
            flush
            actions={
              <Chips
                items={["Alla", ...HOLDING_TYPES].map((t) => ({
                  label: t === "Alla" ? t : TYPE_PLURAL[t],
                  href: t === "Alla" ? "/investeringar" : `/investeringar?typ=${encodeURIComponent(t)}`,
                  active: t === typeFilter,
                }))}
              />
            }
          >
            <Table>
              <thead>
                <tr>
                  <Th>Namn</Th>
                  <Th>Typ</Th>
                  <Th num>Andelar</Th>
                  <Th num>Kurs</Th>
                  <Th num>Värde</Th>
                  <Th num>Insatt</Th>
                  <Th num>Avkastning</Th>
                  <Th>Uppdaterad</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {rows.map((h) => (
                  <tr key={h.id}>
                    <Td className="max-w-[220px] truncate">
                      {h.name}
                      {h.illiquidCalc && <Badge variant="outline" className="ml-1.5">onoterat</Badge>}
                    </Td>
                    <Td className="text-muted-foreground">{h.type}</Td>
                    <Td num>{h.units !== null ? formatNumber(h.units, 4) : "–"}</Td>
                    <Td num>{h.price !== null ? formatNumber(h.price, 4) : "–"}</Td>
                    <Td num>{formatEur(h.value, 2)}</Td>
                    <Td num>{formatEur(h.invested, 2)}</Td>
                    <Td num className={h.unrealized < 0 ? "text-status-red" : h.unrealized > 0 ? "text-status-green" : ""}>
                      {formatSignedEur(h.unrealized)} <span className="text-[11px]">{formatPct(h.returnPct)}</span>
                    </Td>
                    <Td className="text-muted-foreground">{formatDate(h.updated)}</Td>
                    <Td className="text-right">
                      <Link href={`/investeringar?edit=${h.id}#innehav`} className="text-xs text-muted-foreground hover:text-foreground">Redigera</Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Section>

          <Section id="uppdatera" title="Uppdatera värden" description="Fyll i ny kurs för fonder med transaktioner (värdet räknas som andelar × kurs), annars nytt värde. Tomma fält lämnas orörda.">
            <form action={updateValues} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {p.holdings.map((h) =>
                  h.units !== null ? (
                    <Field key={h.id} label={`${h.name} – kurs`} name={`price_${h.id}`} inputMode="decimal" placeholder={h.price !== null ? fmtInput(h.price) : "kurs"} hint={`${formatNumber(h.units, 4)} andelar`} />
                  ) : (
                    <Field key={h.id} label={`${h.name} – värde`} name={`value_${h.id}`} inputMode="decimal" placeholder={fmtInput(h.value)} />
                  ),
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="also_log" defaultChecked className="size-4 accent-[var(--brand)]" />
                  Logga också portföljvärdet för
                </label>
                <Input type="month" name="log_month" defaultValue={thisMonth()} className="w-40" aria-label="Månad att logga" />
                <Button type="submit">Spara värden</Button>
              </div>
            </form>
          </Section>
        </>
      )}

      {showForm && (
        <Section id="innehav" title={editing ? `Redigera ${editing.name}` : "Nytt innehav"} description="Köpvärde och månadssparande används bara för innehav utan transaktioner.">
          <form action={saveHolding} className="space-y-4">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Field label="Namn" name="name" required defaultValue={editing?.name ?? ""} className="col-span-2" />
              <SelectField label="Typ" name="type" defaultValue={editing?.type ?? "Aktie"} options={HOLDING_TYPES.map((t) => ({ value: t, label: t }))} />
              <Field label="ISIN" name="isin" defaultValue={editing?.isin ?? ""} />
              <Field label="Värde (€)" name="value" inputMode="decimal" defaultValue={fmtInput(editing?.value)} />
              <Field label="Köpvärde (€)" name="purchase_value" inputMode="decimal" defaultValue={fmtInput(editing?.purchase_value)} />
              <Field label="Köpdatum" name="purchase_date" type="date" defaultValue={editing ? (editing.purchase_date ?? "") : today()} />
              <Field label="Månadssparande (€)" name="monthly_saving" inputMode="decimal" defaultValue={fmtInput(editing?.monthly_saving)} />
              <Field label="Fast avkastning (%)" name="return_pct_override" inputMode="decimal" hint="Valfritt, ersätter beräkningen." defaultValue={fmtInput(editing?.return_pct_override)} />
              <label className="col-span-2 flex items-center gap-2 self-end pb-2 text-sm">
                <input type="checkbox" name="illiquid" defaultChecked={editing?.illiquid ?? false} className="size-4 accent-[var(--brand)]" />
                Onoterat (räknas inte in i avkastningen)
              </label>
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

      <Section
        id="transaktioner"
        title="Transaktioner"
        description="Insättningar, köp, sälj, utdelningar och avgifter"
        flush
        actions={
          <Chips
            items={["Alla", ...TX_TYPES].map((t) => ({
              label: t,
              href: t === "Alla" ? "/investeringar#transaktioner" : `/investeringar?tx=${encodeURIComponent(t)}#transaktioner`,
              active: t === txFilter,
            }))}
          />
        }
      >
        <form action={saveTransaction} className="grid grid-cols-2 gap-3 border-b border-border p-4 md:grid-cols-4 lg:grid-cols-8">
          <SelectField label="Typ" name="type" defaultValue="Köp" options={TX_TYPES.map((t) => ({ value: t, label: t }))} />
          <Field label="Datum" name="date" type="date" required defaultValue={today()} />
          <SelectField label="Innehav" name="holding_id" className="col-span-2" options={[{ value: "0", label: "– (insättning, uttag, avgift)" }, ...holdings.map((h) => ({ value: String(h.id), label: h.name }))]} />
          <Field label="Andelar" name="units" inputMode="decimal" />
          <Field label="Kurs" name="price" inputMode="decimal" />
          <Field label="Avgift" name="fee" inputMode="decimal" />
          <Field label="Belopp (€)" name="amount" inputMode="decimal" hint="Räknas ut om tomt." />
          <Field label="Anteckning" name="note" className="col-span-2 md:col-span-3 lg:col-span-7" />
          <div className="flex items-end">
            <Button type="submit" className="w-full">Lägg till</Button>
          </div>
        </form>
        {txRows.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Inga transaktioner{txFilter !== "Alla" ? ` av typen ${txFilter.toLowerCase()}` : ""} ännu.</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Datum</Th>
                <Th>Typ</Th>
                <Th>Innehav</Th>
                <Th num>Andelar</Th>
                <Th num>Kurs</Th>
                <Th num>Avgift</Th>
                <Th num>Belopp</Th>
                <Th>Anteckning</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {txRows.map((t) => (
                <tr key={t.id}>
                  <Td>{formatDate(t.date)}</Td>
                  <Td>{t.type}</Td>
                  <Td className="max-w-[200px] truncate">{t.holding_id ? (names[t.holding_id] ?? "–") : "–"}</Td>
                  <Td num>{t.units !== null ? formatNumber(t.units, 4) : "–"}</Td>
                  <Td num>{t.price !== null ? formatNumber(t.price, 4) : "–"}</Td>
                  <Td num>{t.fee ? formatEur(t.fee, 2) : "–"}</Td>
                  <Td num>{formatEur(t.amount, 2)}</Td>
                  <Td className="max-w-[200px] truncate text-muted-foreground">{t.note || "–"}</Td>
                  <Td className="text-right">
                    <form action={deleteTransaction}>
                      <input type="hidden" name="id" value={t.id} />
                      <ConfirmButton variant="ghost" size="sm" className="text-muted-foreground" message="Radera transaktionen?">
                        Radera
                      </ConfirmButton>
                    </form>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Section>

      <Section id="historik" title="Historik" description="Portföljvärdet per månad. Utan totalvärde används innehavens summa i dag." flush>
        <form action={logMonth} className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <Field label="Månad" name="month" type="month" required defaultValue={thisMonth()} className="w-40" />
          <Field label="Totalvärde (valfritt)" name="total" inputMode="decimal" placeholder={fmtInput(Math.round(p.total * 100) / 100)} className="w-48" />
          <Button type="submit">Logga månaden</Button>
        </form>
        {p.months.length === 0 ? (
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
              {[...p.months].reverse().map((m, i, arr) => {
                const prev = arr[i + 1];
                const delta = prev ? Number(m.total) - Number(prev.total) : null;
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate text-right font-mono tabular-nums">{value}</dd>
    </div>
  );
}

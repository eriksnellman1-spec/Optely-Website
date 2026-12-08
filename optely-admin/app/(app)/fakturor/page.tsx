import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, SelectField } from "@/components/ui/field";
import { Kpi } from "@/components/ui/kpi";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { Table, Td, Th } from "@/components/ui/table";
import { deleteInvoice, saveInvoice, setInvoiceStatus } from "@/lib/actions/invoices";
import { loadInvoices } from "@/lib/data";
import { formatDate, formatEur, formatNumber, today } from "@/lib/format";
import { INVOICE_STATUSES, invoiceKpis, invoiceOverdue, invoiceTotal, nextInvoiceNumber, type InvoiceRow } from "@/lib/metrics";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Fakturor" };

const STATUS_VARIANT: Record<string, "secondary" | "blue" | "green" | "outline"> = {
  Utkast: "secondary",
  Skickad: "blue",
  Betald: "green",
  Krediterad: "outline",
};

function plusDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const fmtInput = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

export default async function InvoicesPage({ searchParams }: PageProps<"/fakturor">) {
  const sp = await searchParams;
  const db = await createClient();
  const invoices = await loadInvoices(db);
  const now = today();
  const k = invoiceKpis(invoices, now);

  const filter = typeof sp.status === "string" && (INVOICE_STATUSES as readonly string[]).includes(sp.status) ? sp.status : "Alla";
  const rows = invoices.filter((i) => filter === "Alla" || i.status === filter);
  const editId = typeof sp.edit === "string" ? Number(sp.edit) : 0;
  const editing: InvoiceRow | null = editId ? (invoices.find((i) => i.id === editId) ?? null) : null;
  const showForm = Boolean(editing) || sp.ny === "1" || invoices.length === 0;
  const issued = editing?.issued ?? now;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fakturor"
        description="Optelys fakturor och vad som är obetalt"
        actions={
          <Button asChild>
            <Link href="/fakturor?ny=1#faktura">
              <Plus /> Ny faktura
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Obetalt" value={formatEur(k.outstanding)} sub={`${k.outstandingCount} skickade`} />
        <Kpi label="Förfallet" value={formatEur(k.overdue)} sub={`${k.overdueCount} st`} tone={k.overdueCount > 0 ? "bad" : null} />
        <Kpi label="Betalt denna månad" value={formatEur(k.paidThisMonth)} sub={`totalt ${formatEur(k.paid)} (${k.paidCount} st)`} />
        <Kpi label="Betaltid i snitt" value={k.avgDaysToPay !== null ? `${formatNumber(k.avgDaysToPay, 0)} d` : "–"} sub={`utkast ${formatEur(k.draft)} (${k.draftCount} st)`} />
      </div>

      <Section
        title="Alla fakturor"
        flush
        actions={
          <Chips
            items={["Alla", ...INVOICE_STATUSES].map((s) => ({
              label: s,
              href: s === "Alla" ? "/fakturor" : `/fakturor?status=${encodeURIComponent(s)}`,
              active: s === filter,
              count: s === "Alla" ? invoices.length : invoices.filter((i) => i.status === s).length,
            }))}
          />
        }
      >
        {rows.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={invoices.length === 0 ? "Inga fakturor ännu" : `Inga fakturor med status ${filter.toLowerCase()}`}
            description={invoices.length === 0 ? "Lägg till en faktura nedan eller importera från gamla panelen under Integrationer." : undefined}
            className="m-4"
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Nummer</Th>
                <Th>Kund</Th>
                <Th>Beskrivning</Th>
                <Th num>Belopp</Th>
                <Th>Datum</Th>
                <Th>Förfaller</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const overdue = invoiceOverdue(i, now);
                return (
                  <tr key={i.id}>
                    <Td className="font-mono text-xs">{i.number ?? "–"}</Td>
                    <Td className="max-w-[180px] truncate">{i.customer}</Td>
                    <Td className="max-w-[240px] truncate text-muted-foreground">{i.description || "–"}</Td>
                    <Td num>
                      {formatEur(invoiceTotal(i), 2)}
                      {i.vat > 0 && <div className="text-[11px] text-subtle">exkl. {formatEur(i.amount, 2)}</div>}
                    </Td>
                    <Td>{formatDate(i.issued)}</Td>
                    <Td className={overdue ? "text-status-red" : ""}>{formatDate(i.due)}</Td>
                    <Td>
                      <Badge variant={overdue ? "red" : STATUS_VARIANT[i.status]}>{overdue ? "Förfallen" : i.status}</Badge>
                      {i.status === "Betald" && i.paid_at && <span className="ml-1.5 text-[11px] text-subtle">{formatDate(i.paid_at)}</span>}
                    </Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {i.status === "Skickad" && (
                          <form action={setInvoiceStatus}>
                            <input type="hidden" name="id" value={i.id} />
                            <input type="hidden" name="status" value="Betald" />
                            <Button type="submit" size="sm" variant="outline">Betald</Button>
                          </form>
                        )}
                        {i.status === "Utkast" && (
                          <form action={setInvoiceStatus}>
                            <input type="hidden" name="id" value={i.id} />
                            <input type="hidden" name="status" value="Skickad" />
                            <Button type="submit" size="sm" variant="outline">Skickad</Button>
                          </form>
                        )}
                        <Link href={`/fakturor?edit=${i.id}#faktura`} className="text-xs text-muted-foreground hover:text-foreground">
                          Redigera
                        </Link>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Section>

      {showForm && (
        <Section
          id="faktura"
          title={editing ? `Redigera faktura ${editing.number ?? ""}` : "Ny faktura"}
          description="Belopp exklusive moms. Optely är inte momsregistrerat, så moms är 0 % som standard."
        >
          <form action={saveInvoice} className="space-y-4">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Field label="Nummer" name="number" defaultValue={editing ? (editing.number ?? "") : nextInvoiceNumber(invoices.map((i) => i.number), now.slice(0, 4))} />
              <Field label="Kund" name="customer" required defaultValue={editing?.customer ?? ""} className="col-span-2 md:col-span-3" />
              <Field label="Beskrivning" name="description" defaultValue={editing?.description ?? ""} className="col-span-2 md:col-span-4" />
              <Field label="Belopp (€)" name="amount" inputMode="decimal" required defaultValue={fmtInput(editing?.amount)} />
              <Field label="Moms (%)" name="vat" inputMode="decimal" defaultValue={fmtInput(editing?.vat ?? 0)} />
              <Field label="Fakturadatum" name="issued" type="date" defaultValue={issued} />
              <Field label="Förfallodag" name="due" type="date" defaultValue={editing ? (editing.due ?? "") : plusDays(issued, 14)} />
              <SelectField label="Status" name="status" defaultValue={editing?.status ?? "Utkast"} options={INVOICE_STATUSES.map((s) => ({ value: s, label: s }))} />
              <Field label="Betaldatum" name="paid_at" type="date" defaultValue={editing?.paid_at ?? ""} hint="Sätts till i dag om status är Betald." />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Spara faktura</Button>
              {(editing || sp.ny === "1") && (
                <Button asChild variant="outline">
                  <Link href="/fakturor">Avbryt</Link>
                </Button>
              )}
            </div>
          </form>
          {editing && (
            <form action={deleteInvoice} className="mt-4 border-t border-border pt-4">
              <input type="hidden" name="id" value={editing.id} />
              <ConfirmButton variant="outline" size="sm" className="text-status-red" message="Radera fakturan?">
                Radera fakturan
              </ConfirmButton>
            </form>
          )}
        </Section>
      )}
    </div>
  );
}

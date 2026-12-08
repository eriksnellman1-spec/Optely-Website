import "server-only";

import type { Db } from "@/lib/data";
import { isValidDate, isValidMonth } from "@/lib/format";
import { HOLDING_TYPES, INVOICE_STATUSES, TX_TYPES } from "@/lib/metrics";

/**
 * Imports the JSON file from the old PHP panel (Integrationer → "Ladda ner JSON").
 * MySQL exports every value as a string, so everything is coerced here.
 * Safe to run twice: months and invest months match on month, holdings on name,
 * invoices and transactions on external_id (php-inv-<id> / php-tx-<id> when the row had none).
 */

type Raw = Record<string, unknown>;

const s = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());
const nOr = (v: unknown, fallback: number): number => {
  const x = Number(s(v));
  return s(v) === "" || !Number.isFinite(x) ? fallback : x;
};
const nOrNull = (v: unknown): number | null => (s(v) === "" ? null : nOr(v, 0));
const dateOrNull = (v: unknown): string | null => {
  const d = s(v).slice(0, 10);
  return isValidDate(d) ? d : null;
};
const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((r): r is Raw => typeof r === "object" && r !== null) : []);

export type ImportCounts = {
  månader: number;
  fakturor: number;
  innehav: number;
  portföljmånader: number;
  transaktioner: number;
};

export function looksLikePhpExport(data: unknown): data is Raw {
  return typeof data === "object" && data !== null && ("months" in data || "holdings" in data || "invoices" in data);
}

export async function importPhpExport(db: Db, data: Raw): Promise<ImportCounts> {
  const c: ImportCounts = { månader: 0, fakturor: 0, innehav: 0, portföljmånader: 0, transaktioner: 0 };

  // Economy months
  const months = rows(data.months)
    .filter((m) => isValidMonth(s(m.month)))
    .map((m) => ({
      month: s(m.month),
      revenue: nOr(m.revenue, 0),
      mrr: nOr(m.mrr, 0),
      one_off: nOr(m.one_off, 0),
      costs: nOr(m.costs, 0),
      customers: Math.max(0, Math.round(nOr(m.customers, 0))),
      leads: Math.max(0, Math.round(nOr(m.leads, 0))),
      hours: nOr(m.hours, 0),
      note: s(m.note) || null,
      cum_revenue_override: nOrNull(m.cum_revenue_override),
      cum_net_override: nOrNull(m.cum_net_override),
    }));
  if (months.length) {
    const { error } = await db.from("admin_months").upsert(months, { onConflict: "month" });
    if (error) throw new Error(`Månader: ${error.message}`);
    c.månader = months.length;
  }

  // Invoices
  const invoices = rows(data.invoices)
    .filter((i) => s(i.customer) !== "")
    .map((i) => {
      const status = (INVOICE_STATUSES as readonly string[]).includes(s(i.status)) ? s(i.status) : "Utkast";
      return {
        number: s(i.number) || null,
        customer: s(i.customer),
        description: s(i.description),
        amount: nOr(i.amount, 0),
        vat: nOr(i.vat, 0),
        issued: dateOrNull(i.issued),
        due: dateOrNull(i.due),
        status,
        paid_at: dateOrNull(i.paid_at),
        source: s(i.source) || "import",
        external_id: s(i.external_id) || `php-inv-${s(i.id)}`,
      };
    });
  if (invoices.length) {
    const { error } = await db.from("admin_invoices").upsert(invoices, { onConflict: "external_id" });
    if (error) throw new Error(`Fakturor: ${error.message}`);
    c.fakturor = invoices.length;
  }

  // Holdings – keep a map from the old MySQL id to the new id for the transactions.
  const oldHoldings = rows(data.holdings).filter((h) => s(h.name) !== "");
  const idMap = new Map<string, number>();
  if (oldHoldings.length) {
    const payload = oldHoldings.map((h) => ({
      name: s(h.name),
      type: (HOLDING_TYPES as readonly string[]).includes(s(h.type)) ? s(h.type) : "Aktie",
      isin: s(h.isin) || null,
      value: nOr(h.value, 0),
      price: nOrNull(h.price),
      purchase_value: nOr(h.purchase_value, 0),
      purchase_date: dateOrNull(h.purchase_date),
      monthly_saving: nOr(h.monthly_saving, 0),
      illiquid: s(h.illiquid) === "1" || s(h.illiquid) === "true",
      return_pct_override: nOrNull(h.return_pct_override),
      updated: dateOrNull(h.updated),
    }));
    const { data: saved, error } = await db.from("admin_holdings").upsert(payload, { onConflict: "name" }).select("id, name");
    if (error) throw new Error(`Innehav: ${error.message}`);
    const byName = new Map((saved ?? []).map((r) => [r.name, r.id]));
    for (const h of oldHoldings) {
      const id = byName.get(s(h.name));
      if (id !== undefined) idMap.set(s(h.id), id);
    }
    c.innehav = payload.length;
  }

  // Portfolio months
  const investMonths = rows(data.invest_months)
    .filter((m) => isValidMonth(s(m.month)))
    .map((m) => {
      let snapshot: unknown = null;
      try {
        snapshot = typeof m.snapshot === "string" && m.snapshot ? JSON.parse(m.snapshot) : (m.snapshot ?? null);
      } catch {
        snapshot = null;
      }
      return { month: s(m.month), total: nOr(m.total, 0), snapshot: snapshot as never };
    });
  if (investMonths.length) {
    const { error } = await db.from("admin_invest_months").upsert(investMonths, { onConflict: "month" });
    if (error) throw new Error(`Portföljmånader: ${error.message}`);
    c.portföljmånader = investMonths.length;
  }

  // Transactions
  const txs = rows(data.invest_transactions)
    .filter((t) => (TX_TYPES as readonly string[]).includes(s(t.type)) && dateOrNull(t.date) && nOr(t.amount, 0) > 0)
    .map((t) => {
      const oldHid = s(t.holding_id);
      const holdingId = oldHid ? (idMap.get(oldHid) ?? null) : null;
      if (oldHid && holdingId === null) throw new Error(`Transaktion ${s(t.id)} pekar på ett innehav (id ${oldHid}) som saknas i filen.`);
      return {
        date: dateOrNull(t.date) as string,
        type: s(t.type),
        holding_id: holdingId,
        units: nOrNull(t.units),
        price: nOrNull(t.price),
        fee: nOr(t.fee, 0),
        amount: nOr(t.amount, 0),
        note: s(t.note).slice(0, 255),
        external_id: s(t.external_id) || `php-tx-${s(t.id)}`,
      };
    });
  if (txs.length) {
    const { error } = await db.from("admin_invest_transactions").upsert(txs, { onConflict: "external_id" });
    if (error) throw new Error(`Transaktioner: ${error.message}`);
    c.transaktioner = txs.length;
  }

  return c;
}

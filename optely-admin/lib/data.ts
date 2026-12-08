import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { today } from "@/lib/format";
import {
  economySeries,
  portfolio,
  portfolioSnapshot,
  txSummary,
  type HoldingRow,
  type InvestMonthRow,
  type InvoiceRow,
  type MonthRow,
  type TxRow,
} from "@/lib/metrics";
import type { Database } from "@/lib/supabase/types";

/** Works with both the signed-in client (pages, actions) and the service client (API, Stripe). */
export type Db = SupabaseClient<Database>;

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function loadMonths(db: Db): Promise<MonthRow[]> {
  return must(await db.from("admin_months").select("*").order("month"));
}

export async function loadInvoices(db: Db): Promise<InvoiceRow[]> {
  return must(await db.from("admin_invoices").select("*").order("issued", { ascending: false, nullsFirst: true }).order("id", { ascending: false }));
}

export async function loadHoldings(db: Db): Promise<HoldingRow[]> {
  return must(await db.from("admin_holdings").select("*").order("value", { ascending: false }));
}

export async function loadInvestMonths(db: Db): Promise<InvestMonthRow[]> {
  return must(await db.from("admin_invest_months").select("month, total, snapshot").order("month"));
}

export async function loadTransactions(db: Db): Promise<TxRow[]> {
  return must(
    await db
      .from("admin_invest_transactions")
      .select("id, date, type, holding_id, units, price, fee, amount, note")
      .order("date", { ascending: false })
      .order("id", { ascending: false }),
  );
}

export async function loadEconomy(db: Db) {
  const [months, invoices] = await Promise.all([loadMonths(db), loadInvoices(db)]);
  return { series: economySeries(months, invoices), invoices };
}

export async function loadPortfolio(db: Db) {
  const [holdings, months, txs] = await Promise.all([loadHoldings(db), loadInvestMonths(db), loadTransactions(db)]);
  return { portfolio: portfolio(holdings, months, txs, today()), transactions: txs, holdings };
}

/** Saves today's holdings (plus cash) as the portfolio value for a month (overwrites the month). */
export async function logPortfolioMonth(db: Db, month: string, total?: number | null): Promise<number> {
  const [holdings, txs] = await Promise.all([loadHoldings(db), loadTransactions(db)]);
  const snap = portfolioSnapshot(holdings, txs, today());
  const sum = total ?? snap.total;
  must(
    await db
      .from("admin_invest_months")
      .upsert({ month, total: sum, snapshot: snap.snapshot }, { onConflict: "month" })
      .select("id"),
  );
  return sum;
}

/** Updates a holding's value from price × units. Returns the new value. */
export async function setHoldingPrice(db: Db, holdingId: number, price: number, units: number): Promise<number> {
  const value = Math.round(price * units * 100) / 100;
  must(await db.from("admin_holdings").update({ price, value, updated: today() }).eq("id", holdingId).select("id"));
  return value;
}

/** Keeps a holding's value in step with its units after a buy/sell is added or removed. */
export async function resyncHoldingUnits(db: Db, holdingId: number, priceOverride?: number | null) {
  const { data: h, error } = await db.from("admin_holdings").select("price").eq("id", holdingId).maybeSingle();
  if (error) throw new Error(error.message);
  const price = priceOverride ?? h?.price ?? null;
  if (price === null) return;
  const txs = await loadTransactions(db);
  const units = txSummary(txs, today()).perHolding[holdingId]?.units ?? 0;
  await setHoldingPrice(db, holdingId, price, units);
}

export async function logEvent(db: Db, source: string, type: string, summary: string, ok = true) {
  await db.from("admin_events").insert({ source, type, summary: summary.slice(0, 500), ok });
}

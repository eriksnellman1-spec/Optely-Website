import assert from "node:assert/strict";
import { test } from "node:test";

import {
  economyKpis,
  economySeries,
  invoiceKpis,
  monthsBetween,
  nextInvoiceNumber,
  portfolio,
  txSummary,
  xirr,
  type MonthRow,
  type TxRow,
} from "./metrics.ts";

const month = (m: string, revenue: number, costs: number, extra: Partial<MonthRow> = {}): MonthRow => ({
  month: m, revenue, mrr: 0, one_off: 0, costs, customers: 0, leads: 0, hours: 0, note: null,
  cum_revenue_override: null, cum_net_override: null, ...extra,
});

test("cumulative series respect overrides", () => {
  const s = economySeries([month("2026-02", 100, 10), month("2026-01", 50, 0, { cum_revenue_override: 1000 })], []);
  assert.equal(s[0].cum_revenue, 1000);
  assert.equal(s[1].cum_revenue, 1100);
  assert.equal(s[1].cum_net, 140);
  const k = economyKpis(s);
  assert.equal(k?.revenueChange, 100);
  assert.equal(k?.ytdRevenue, 150);
});

test("invoice numbering and KPIs", () => {
  assert.equal(nextInvoiceNumber(["2026-004", "2026-012", "2025-099", null], "2026"), "2026-013");
  assert.equal(nextInvoiceNumber([], "2027"), "2027-001");
  const k = invoiceKpis(
    [
      { id: 1, number: "1", customer: "A", description: "", amount: 100, vat: 0, issued: "2026-11-01", due: "2026-11-15", status: "Skickad", paid_at: null, source: "manuell", external_id: null },
      { id: 2, number: "2", customer: "B", description: "", amount: 200, vat: 25.5, issued: "2026-12-01", due: null, status: "Betald", paid_at: "2026-12-05", source: "manuell", external_id: null },
    ],
    "2026-12-08",
  );
  assert.equal(k.overdueCount, 1);
  assert.ok(Math.abs(k.paid - 251) < 1e-9);
  assert.equal(k.avgDaysToPay, 4);
});

test("monthsBetween is at least 1", () => {
  assert.equal(monthsBetween("2026-12-01", "2026-12-08"), 1);
  assert.equal(monthsBetween("2026-01-15", "2026-12-08"), 10);
});

test("xirr of 10 % over one year", () => {
  const r = xirr([["2025-01-01", -1000], ["2026-01-01", 1100]]);
  assert.ok(r !== null && Math.abs(r - 10) < 0.05);
});

test("account-level portfolio uses net deposits", () => {
  const txs: TxRow[] = [
    { id: 1, date: "2026-01-10", type: "Insättning", holding_id: null, units: null, price: null, fee: 0, amount: 1000, note: "" },
    { id: 2, date: "2026-01-11", type: "Köp", holding_id: 6, units: 10, price: 99.9, fee: 0, amount: 999, note: "" },
  ];
  const s = txSummary(txs, "2026-12-08");
  assert.equal(s.cash, 1);
  const p = portfolio(
    [{ id: 6, name: "Vanguard", type: "Fond", isin: null, value: 1100, price: 110, purchase_value: 0, purchase_date: null, monthly_saving: 0, illiquid: false, return_pct_override: null, updated: null }],
    [], txs, "2026-12-08",
  );
  assert.equal(p.total, 1101);
  assert.equal(p.invested, 1000);
  assert.equal(p.unrealized, 101);
  assert.ok(p.cagr !== null && p.cagr > 10);
});

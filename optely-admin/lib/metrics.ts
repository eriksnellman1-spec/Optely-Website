/**
 * Calculations for economy, invoices and investments.
 * Ported 1:1 from the PHP panel (app/metrics.php) so the numbers match.
 * Pure functions: no database access, so they can be unit tested (lib/metrics.test.ts).
 */

// ------------------------------------------------------------------ types

export type MonthRow = {
  month: string;
  revenue: number;
  mrr: number;
  one_off: number;
  costs: number;
  customers: number;
  leads: number;
  hours: number;
  note: string | null;
  cum_revenue_override: number | null;
  cum_net_override: number | null;
};

export type InvoiceRow = {
  id: number;
  number: string | null;
  customer: string;
  description: string;
  amount: number;
  vat: number;
  issued: string | null;
  due: string | null;
  status: string;
  paid_at: string | null;
  source: string;
  external_id: string | null;
};

export type HoldingRow = {
  id: number;
  name: string;
  type: string;
  isin: string | null;
  value: number;
  price: number | null;
  purchase_value: number;
  purchase_date: string | null;
  monthly_saving: number;
  illiquid: boolean;
  return_pct_override: number | null;
  updated: string | null;
};

export type InvestMonthRow = { month: string; total: number; snapshot: unknown };

export type TxRow = {
  id: number;
  date: string;
  type: string;
  holding_id: number | null;
  units: number | null;
  price: number | null;
  fee: number;
  amount: number;
  note: string;
};

export const INVOICE_STATUSES = ["Utkast", "Skickad", "Betald", "Krediterad"] as const;
export const HOLDING_TYPES = ["Aktie", "Fond", "Fastighet"] as const;
export const TX_TYPES = ["Insättning", "Uttag", "Köp", "Sälj", "Utdelning", "Avgift"] as const;
/** Transaction types that belong to a holding. */
export const TX_HOLDING_TYPES = ["Köp", "Sälj", "Utdelning"];

// ------------------------------------------------------------------ helpers

const n = (v: unknown): number => (v === null || v === undefined || v === "" ? 0 : Number(v));

/** Change in percent, null when there is nothing to compare with. */
export function changePct(cur: number, prev: number | null | undefined): number | null {
  if (prev === null || prev === undefined || prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

/** Whole months between two dates (at least 1, so it can be divided by). */
export function monthsBetween(from: string | null | undefined, to: string): number {
  if (!from) return 1;
  const a = new Date(`${from.slice(0, 10)}T00:00:00Z`);
  const b = new Date(`${to.slice(0, 10)}T00:00:00Z`);
  let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (b.getUTCDate() < a.getUTCDate()) m -= 1;
  return Math.max(1, m);
}

function addMonths(date: string, months: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

// ------------------------------------------------------------------ economy

export type SeriesRow = MonthRow & { net: number; cum_revenue: number; cum_net: number; paid_invoices: number };

/** Sum of paid invoices (excl. VAT) per payment month – to reconcile against the manual figures. */
export function paidInvoicesByMonth(invoices: InvoiceRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of invoices) {
    const d = i.paid_at ?? i.issued;
    if (i.status !== "Betald" || !d) continue;
    const m = d.slice(0, 7);
    out[m] = (out[m] ?? 0) + n(i.amount);
  }
  return out;
}

/** All months, oldest first, with cumulative series (a fixed cumulative value replaces the running sum). */
export function economySeries(months: MonthRow[], invoices: InvoiceRow[]): SeriesRow[] {
  const paid = paidInvoicesByMonth(invoices);
  let sum = 0;
  let net = 0;
  return [...months]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((raw) => {
      const r = {
        ...raw,
        revenue: n(raw.revenue),
        mrr: n(raw.mrr),
        one_off: n(raw.one_off),
        costs: n(raw.costs),
        hours: n(raw.hours),
        customers: n(raw.customers),
        leads: n(raw.leads),
      };
      sum += r.revenue;
      net += r.revenue - r.costs;
      if (r.cum_revenue_override !== null) sum = n(r.cum_revenue_override);
      if (r.cum_net_override !== null) net = n(r.cum_net_override);
      return { ...r, net: r.revenue - r.costs, cum_revenue: sum, cum_net: net, paid_invoices: paid[r.month] ?? 0 };
    });
}

export type EconomyKpis = ReturnType<typeof economyKpis>;

/** KPIs for a chosen month (or the latest month). */
export function economyKpis(series: SeriesRow[], month?: string | null) {
  if (series.length === 0) return null;
  let idx = series.length - 1;
  if (month) {
    const found = series.findIndex((r) => r.month === month);
    if (found >= 0) idx = found;
  }
  const cur = series[idx];
  const prev = idx > 0 ? series[idx - 1] : null;

  const last3 = series.slice(Math.max(0, idx - 2), idx + 1);
  const avg3 = last3.reduce((s, r) => s + r.revenue, 0) / last3.length;

  const year = cur.month.slice(0, 4);
  let ytdRevenue = 0;
  let ytdNet = 0;
  let ytdHours = 0;
  series.slice(0, idx + 1).forEach((r) => {
    if (r.month.startsWith(year)) {
      ytdRevenue += r.revenue;
      ytdNet += r.net;
      ytdHours += r.hours;
    }
  });

  return {
    month: cur.month,
    prevMonth: prev?.month ?? null,
    revenue: cur.revenue,
    revenueChange: changePct(cur.revenue, prev?.revenue),
    mrr: cur.mrr,
    arr: cur.mrr * 12,
    mrrChange: changePct(cur.mrr, prev?.mrr),
    oneOff: cur.one_off,
    costs: cur.costs,
    net: cur.net,
    netChange: changePct(cur.net, prev?.net),
    margin: cur.revenue > 0 ? (cur.net / cur.revenue) * 100 : null,
    cumRevenue: cur.cum_revenue,
    cumNet: cur.cum_net,
    customers: cur.customers,
    customersDelta: prev ? cur.customers - prev.customers : null,
    arpc: cur.customers > 0 ? cur.revenue / cur.customers : null,
    leads: cur.leads,
    hours: cur.hours,
    hourlyRate: cur.hours > 0 ? cur.revenue / cur.hours : null,
    avg3Revenue: avg3,
    ytdRevenue,
    ytdNet,
    ytdHourlyRate: ytdHours > 0 ? ytdRevenue / ytdHours : null,
    paidInvoices: cur.paid_invoices,
    note: cur.note ?? "",
  };
}

// ------------------------------------------------------------------ invoices

export function invoiceTotal(i: Pick<InvoiceRow, "amount" | "vat">): number {
  return n(i.amount) * (1 + n(i.vat) / 100);
}

export function invoiceOverdue(i: Pick<InvoiceRow, "status" | "due">, todayIso: string): boolean {
  return i.status === "Skickad" && !!i.due && i.due < todayIso;
}

export function invoiceKpis(invoices: InvoiceRow[], todayIso: string) {
  const k = {
    outstanding: 0,
    outstandingCount: 0,
    overdue: 0,
    overdueCount: 0,
    paid: 0,
    paidCount: 0,
    draft: 0,
    draftCount: 0,
    paidThisMonth: 0,
    avgDaysToPay: null as number | null,
  };
  const days: number[] = [];
  const month = todayIso.slice(0, 7);
  for (const i of invoices) {
    const t = invoiceTotal(i);
    if (i.status === "Skickad") {
      k.outstanding += t;
      k.outstandingCount++;
      if (invoiceOverdue(i, todayIso)) {
        k.overdue += t;
        k.overdueCount++;
      }
    } else if (i.status === "Betald") {
      k.paid += t;
      k.paidCount++;
      if ((i.paid_at ?? i.issued ?? "").slice(0, 7) === month) k.paidThisMonth += t;
      if (i.paid_at && i.issued) {
        days.push(Math.max(0, (Date.parse(i.paid_at) - Date.parse(i.issued)) / 86_400_000));
      }
    } else if (i.status === "Utkast") {
      k.draft += t;
      k.draftCount++;
    }
  }
  if (days.length) k.avgDaysToPay = days.reduce((a, b) => a + b, 0) / days.length;
  return k;
}

/** Next free invoice number in the form YYYY-NNN. */
export function nextInvoiceNumber(numbers: (string | null)[], year: string): string {
  let max = 0;
  for (const num of numbers) {
    if (!num || !num.startsWith(`${year}-`)) continue;
    const v = parseInt(num.slice(5), 10);
    if (Number.isFinite(v) && v > max) max = v;
  }
  return `${year}-${String(max + 1).padStart(3, "0")}`;
}

// ------------------------------------------------------------------ investments

export function holdingIlliquid(h: Pick<HoldingRow, "illiquid" | "name">): boolean {
  return h.illiquid || /wideotes/i.test(h.name);
}

export type PerHolding = { units: number; bought: number; sold: number; dividends: number; first: string };

export type TxSummary = ReturnType<typeof txSummary>;

/** Sums the transactions: deposits, cash and per holding (units, bought, sold). */
export function txSummary(txs: TxRow[], todayIso: string) {
  const sixMonthsAgo = addMonths(todayIso, -6);
  const s = {
    deposits: 0,
    withdrawals: 0,
    buys: 0,
    sells: 0,
    dividends: 0,
    fees: 0,
    depositCount: 0,
    deposits6m: 0,
    firstDate: null as string | null,
    perHolding: {} as Record<number, PerHolding>,
  };
  for (const t of txs) {
    const a = n(t.amount);
    const hid = t.holding_id;
    if (s.firstDate === null || t.date < s.firstDate) s.firstDate = t.date;
    if (hid !== null) {
      s.perHolding[hid] ??= { units: 0, bought: 0, sold: 0, dividends: 0, first: t.date };
      if (t.date < s.perHolding[hid].first) s.perHolding[hid].first = t.date;
    }
    switch (t.type) {
      case "Insättning":
        s.deposits += a;
        s.depositCount++;
        if (t.date > sixMonthsAgo) s.deposits6m += a;
        break;
      case "Uttag":
        s.withdrawals += a;
        break;
      case "Köp":
        s.buys += a;
        if (hid !== null) {
          s.perHolding[hid].units += n(t.units);
          s.perHolding[hid].bought += a;
        }
        break;
      case "Sälj":
        s.sells += a;
        if (hid !== null) {
          s.perHolding[hid].units -= n(t.units);
          s.perHolding[hid].sold += a;
        }
        break;
      case "Utdelning":
        s.dividends += a;
        if (hid !== null) s.perHolding[hid].dividends += a;
        break;
      case "Avgift":
        s.fees += a;
        break;
    }
  }
  const netDeposits = s.deposits - s.withdrawals;
  const cash = Math.round((netDeposits - s.buys + s.sells + s.dividends - s.fees) * 100) / 100;
  return { ...s, netDeposits, cash, hasDeposits: s.depositCount > 0 };
}

/** Annual return (XIRR) for cash flows. Deposits negative, the end value positive. Percent. */
export function xirr(flows: [string, number][]): number | null {
  if (flows.length < 2) return null;
  const times = flows.map(([d]) => Date.parse(`${d}T00:00:00Z`));
  const t0 = Math.min(...times);
  const npv = (r: number) =>
    flows.reduce((sum, [, a], i) => sum + a / Math.pow(1 + r, (times[i] - t0) / 86_400_000 / 365), 0);
  let lo = -0.99;
  let hi = 10;
  let fLo = npv(lo);
  const fHi = npv(hi);
  if (fLo * fHi > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 0.0001) break;
    if (fLo * fMid < 0) {
      hi = mid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return ((lo + hi) / 2) * 100;
}

type HoldingWithTx = HoldingRow & { tx?: PerHolding };

/** Capital put into a holding. With transactions: bought − sold. Otherwise: first buy + monthly saving. */
export function holdingInvested(h: HoldingWithTx, todayIso: string): number {
  if (h.tx) return h.tx.bought - h.tx.sold;
  return n(h.purchase_value) + n(h.monthly_saving) * monthsBetween(h.purchase_date, todayIso);
}

export function holdingReturnPct(h: HoldingWithTx, todayIso: string): number | null {
  if (h.return_pct_override !== null) return n(h.return_pct_override);
  const inv = holdingInvested(h, todayIso);
  return inv > 0 ? ((n(h.value) - inv) / inv) * 100 : null;
}

export function holdingUnrealized(h: HoldingWithTx, todayIso: string): number {
  if (h.return_pct_override !== null) return (holdingInvested(h, todayIso) * n(h.return_pct_override)) / 100;
  return n(h.value) - holdingInvested(h, todayIso);
}

export type PortfolioHolding = HoldingWithTx & {
  illiquidCalc: boolean;
  invested: number;
  unrealized: number;
  returnPct: number | null;
  units: number | null;
};

export type Portfolio = ReturnType<typeof portfolio>;

export function portfolio(holdingsIn: HoldingRow[], monthsIn: InvestMonthRow[], txs: TxRow[], todayIso: string) {
  const holdings = [...holdingsIn].sort((a, b) => n(b.value) - n(a.value));
  const months = [...monthsIn].sort((a, b) => a.month.localeCompare(b.month));
  const tx = txSummary(txs, todayIso);
  // With deposits, return is calculated at account level: value + cash − net deposits.
  const account = tx.hasDeposits;

  let total = 0;
  let liquidValue = 0;
  let invested = 0;
  let unrealized = 0;
  let monthReturn = 0;
  let monthlySaving = 0;
  let savedViaMonthly = 0;
  let portfolioMonths = 0;
  let txValue = 0;
  let otherLiquid = 0;
  const byType: Record<string, number> = { Aktie: 0, Fond: 0, Fastighet: 0 };
  const rows: PortfolioHolding[] = [];

  for (const base of holdings) {
    const h: HoldingWithTx = tx.perHolding[base.id] ? { ...base, tx: tx.perHolding[base.id] } : { ...base };
    const value = n(h.value);
    total += value;
    byType[h.type] = (byType[h.type] ?? 0) + value;
    const illiquid = holdingIlliquid(h);
    const hInvested = holdingInvested(h, todayIso);
    const hUnreal = holdingUnrealized(h, todayIso);
    const hMonths = monthsBetween(h.tx ? h.tx.first : h.purchase_date, todayIso);
    if (!illiquid) {
      liquidValue += value;
      portfolioMonths = Math.max(portfolioMonths, hMonths);
      if (account && h.tx) {
        txValue += value;
      } else {
        otherLiquid++;
        invested += hInvested;
        unrealized += hUnreal;
        monthReturn += hUnreal / hMonths;
        monthlySaving += n(h.monthly_saving);
        savedViaMonthly += n(h.monthly_saving) * hMonths;
      }
    }
    rows.push({
      ...h,
      illiquidCalc: illiquid,
      invested: hInvested,
      unrealized: hUnreal,
      returnPct: holdingReturnPct(h, todayIso),
      units: h.tx ? h.tx.units : null,
    });
  }

  let cagr: number | null = null;
  let accountValue = 0;
  if (account) {
    const accountMonths = monthsBetween(tx.firstDate, todayIso);
    portfolioMonths = Math.max(portfolioMonths, accountMonths);
    total += tx.cash;
    liquidValue += tx.cash;
    accountValue = txValue + tx.cash;
    const accountUnreal = accountValue - tx.netDeposits;
    invested += tx.netDeposits;
    unrealized += accountUnreal;
    monthReturn += accountUnreal / accountMonths;
    monthlySaving += tx.deposits6m / 6;
    savedViaMonthly += tx.netDeposits;
    // Annual return that accounts for when the money was deposited (XIRR)
    if (otherLiquid === 0 && accountMonths >= 6 && accountValue > 0) {
      const flows: [string, number][] = [];
      for (const t of txs) {
        if (t.type === "Insättning") flows.push([t.date, -n(t.amount)]);
        else if (t.type === "Uttag") flows.push([t.date, n(t.amount)]);
      }
      flows.push([todayIso, accountValue]);
      cagr = xirr(flows);
    }
  }

  const years = portfolioMonths / 12;
  if (cagr === null && !(account && otherLiquid === 0)) {
    cagr =
      invested > 0 && years >= 0.5 && liquidValue > 0 ? (Math.pow(liquidValue / invested, 1 / years) - 1) * 100 : null;
  }

  const liquidRows = rows.filter((r) => !r.illiquidCalc);
  let best: PortfolioHolding | null = null;
  let worst: PortfolioHolding | null = null;
  let biggest: PortfolioHolding | null = null;
  let winners = 0;
  for (const r of liquidRows) {
    const rel = r.returnPct ?? 0;
    if (best === null || rel > (best.returnPct ?? 0)) best = r;
    if (worst === null || rel < (worst.returnPct ?? 0)) worst = r;
    if (biggest === null || n(r.value) > n(biggest.value)) biggest = r;
    if (r.unrealized > 0) winners++;
  }

  const last = months.length ? months[months.length - 1] : null;
  const prev = months.length > 1 ? months[months.length - 2] : null;
  const cash = account ? tx.cash : 0;

  return {
    holdings: rows,
    months,
    tx,
    account,
    cash,
    total,
    liquid: liquidValue,
    illiquid: total - liquidValue,
    invested,
    unrealized,
    returnPct: invested > 0 ? (unrealized / invested) * 100 : null,
    monthReturn,
    monthlySaving,
    savedViaMonthly,
    portfolioMonths,
    years,
    cagr,
    best,
    worst,
    biggest,
    winners,
    liquidCount: liquidRows.length,
    avgHolding: holdings.length ? (total - cash) / holdings.length : 0,
    forecast12: liquidValue + monthlySaving * 12 + monthReturn * 12,
    byType,
    lastLogged: last,
    loggedDelta: last && prev ? n(last.total) - n(prev.total) : null,
    loggedPct: last ? changePct(n(last.total), prev ? n(prev.total) : null) : null,
    lastInSync: !last || Math.abs(n(last.total) - total) < 0.5,
  };
}

/** Snapshot of today's holdings (plus cash) for logging a portfolio month. */
export function portfolioSnapshot(holdings: Pick<HoldingRow, "name" | "value">[], txs: TxRow[], todayIso: string) {
  const snapshot = [...holdings]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((h) => ({ name: h.name, value: n(h.value) }));
  const tx = txSummary(txs, todayIso);
  if (tx.hasDeposits && Math.abs(tx.cash) >= 0.01) snapshot.push({ name: "Kontanter", value: tx.cash });
  const total = Math.round(snapshot.reduce((s, x) => s + x.value, 0) * 100) / 100;
  return { snapshot, total };
}

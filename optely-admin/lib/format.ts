/** Formatting per the house rules: 31.10.2026, 14:05, Europe/Helsinki, 1 250 €. */

export const TIME_ZONE = "Europe/Helsinki";
const LOCALE = "sv-FI";

const dateFmt = new Intl.DateTimeFormat("fi-FI", { timeZone: TIME_ZONE, day: "numeric", month: "numeric", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("fi-FI", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false });
const monthFmt = new Intl.DateTimeFormat(LOCALE, { month: "long", year: "numeric", timeZone: "UTC" });
const monthShortFmt = new Intl.DateTimeFormat(LOCALE, { month: "short", timeZone: "UTC" });

const clean = (s: string) => s.replace(/[  ]/g, " ");

/** Today's date in Helsinki as YYYY-MM-DD. */
export function today(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

/** Current month in Helsinki as YYYY-MM. */
export function thisMonth(now: Date = new Date()): string {
  return today(now).slice(0, 7);
}

/** 31.10.2026 – accepts YYYY-MM-DD (treated as a calendar date) or a timestamp. */
export function formatDate(d: string | Date | null | undefined): string {
  if (!d) return "–";
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split("-").map(Number);
    return `${day}.${m}.${y}`;
  }
  return dateFmt.format(d instanceof Date ? d : new Date(d));
}

/** 31.10.2026 14:05 */
export function formatDateTime(d: string | Date): string {
  const date = d instanceof Date ? d : new Date(d);
  return `${dateFmt.format(date)} ${timeFmt.format(date).replace(".", ":")}`;
}

/** "november 2026" from "2026-11". */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return monthFmt.format(new Date(Date.UTC(y, m - 1, 1)));
}

/** "nov" from "2026-11". */
export function monthShort(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return monthShortFmt.format(new Date(Date.UTC(y, m - 1, 1))).replace(".", "");
}

/** 1 250 € (no decimals by default). */
export function formatEur(value: number, decimals = 0): string {
  return clean(
    new Intl.NumberFormat(LOCALE, {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value),
  );
}

/** +1 250 € / −300 € */
export function formatSignedEur(value: number, decimals = 0): string {
  const s = formatEur(Math.abs(value), decimals);
  if (Math.abs(value) < 0.005) return s;
  return (value > 0 ? "+" : "−") + s;
}

/** 1 250,5 */
export function formatNumber(value: number, decimals = 1): string {
  return clean(new Intl.NumberFormat(LOCALE, { maximumFractionDigits: decimals }).format(value));
}

/** +4,2 % */
export function formatPct(value: number | null | undefined, signed = true): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "–";
  const s = `${formatNumber(Math.abs(value), 1)} %`;
  if (!signed) return (value < 0 ? "−" : "") + s;
  return (value > 0 ? "+" : value < 0 ? "−" : "") + s;
}

/** Parses Finnish/Swedish number input: "1 250,50" → 1250.5. Empty → null. */
export function parseNumber(raw: FormDataEntryValue | string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).replace(/[\s  €%]/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export function isValidMonth(m: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
}

export function isValidDate(d: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

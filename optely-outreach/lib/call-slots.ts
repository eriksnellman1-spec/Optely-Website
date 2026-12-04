import type { CallCardData } from "@/components/ringpass/call-card";
/**
 * Ringtider (beslut 2026-12-02). Sparas i settings.call_slots:
 *   { minutes_per_call, weekly: [{ day, start, end }], extra: [{ date, start, end }], skip: [{ date, start }] }
 * Samtalen i kö fördelas på ringtiderna i prioordning. Det som inte ryms, eller inte hanns med,
 * hamnar på nästa ringtid. Inget blir försenat.
 */
import type { Json } from "@/lib/supabase/types";

export const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export const WEEKDAY_LABEL: Record<Weekday, string> = {
  monday: "Måndag",
  tuesday: "Tisdag",
  wednesday: "Onsdag",
  thursday: "Torsdag",
  friday: "Fredag",
  saturday: "Lördag",
  sunday: "Söndag",
};

export type WeeklySlot = { day: Weekday; start: string; end: string };
export type ExtraSlot = { date: string; start: string; end: string };
export type SkipSlot = { date: string; start: string };
export type CallSlotConfig = {
  minutesPerCall: number;
  weekly: WeeklySlot[];
  extra: ExtraSlot[];
  skip: SkipSlot[];
};

export const DEFAULT_MINUTES_PER_CALL = 5;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const isTime = (v: unknown): v is string => typeof v === "string" && TIME.test(v);
export const isDate = (v: unknown): v is string => typeof v === "string" && DATE.test(v);
export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function rec(v: Json | undefined | null): Record<string, Json | undefined> {
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}
function arr(v: Json | undefined): Json[] {
  return Array.isArray(v) ? v : [];
}

export function parseCallSlots(value: Json | null | undefined): CallSlotConfig {
  const v = rec(value);
  const mpc = typeof v.minutes_per_call === "number" && v.minutes_per_call > 0 ? v.minutes_per_call : DEFAULT_MINUTES_PER_CALL;
  const weekly = arr(v.weekly).flatMap((x) => {
    const r = rec(x);
    return WEEKDAYS.includes(r.day as Weekday) && isTime(r.start) && isTime(r.end) && r.start < r.end
      ? [{ day: r.day as Weekday, start: r.start, end: r.end }]
      : [];
  });
  const extra = arr(v.extra).flatMap((x) => {
    const r = rec(x);
    return isDate(r.date) && isTime(r.start) && isTime(r.end) && r.start < r.end ? [{ date: r.date, start: r.start, end: r.end }] : [];
  });
  const skip = arr(v.skip).flatMap((x) => {
    const r = rec(x);
    return isDate(r.date) && isTime(r.start) ? [{ date: r.date, start: r.start }] : [];
  });
  return { minutesPerCall: mpc, weekly, extra, skip };
}

export function serializeCallSlots(c: CallSlotConfig): Json {
  return {
    minutes_per_call: c.minutesPerCall,
    weekly: c.weekly.map((s) => ({ day: s.day, start: s.start, end: s.end })),
    extra: c.extra.map((s) => ({ date: s.date, start: s.start, end: s.end })),
    skip: c.skip.map((s) => ({ date: s.date, start: s.start })),
  };
}

/** Veckodag för "YYYY-MM-DD". */
export function weekdayOf(date: string): Weekday {
  const d = new Date(date + "T12:00:00Z").getUTCDay(); // 0 = söndag
  return WEEKDAYS[(d + 6) % 7];
}

export type DaySlot = { date: string; start: string; end: string; extra: boolean };

/** Ringtiderna en viss dag: veckoschemat minus strukna, plus enstaka tider. */
export function slotsForDate(c: CallSlotConfig, date: string): DaySlot[] {
  const day = weekdayOf(date);
  const weekly = c.weekly
    .filter((s) => s.day === day && !c.skip.some((k) => k.date === date && k.start === s.start))
    .map((s) => ({ date, start: s.start, end: s.end, extra: false }));
  const extra = c.extra.filter((s) => s.date === date).map((s) => ({ date, start: s.start, end: s.end, extra: true }));
  return [...weekly, ...extra].sort((a, b) => a.start.localeCompare(b.start));
}

export type CallKind = "svar" | "sekvens" | "partnersekvens" | "uppfoljning" | "kall";
export const CALL_KIND_LABEL: Record<CallKind, string> = {
  svar: "Svar",
  sekvens: "Sekvens",
  partnersekvens: "Partnersekvens",
  uppfoljning: "Uppföljning",
  kall: "Kall",
};
const KIND_ORDER: Record<CallKind, number> = { svar: 0, sekvens: 1, partnersekvens: 1, uppfoljning: 1, kall: 2 };

export type PlannedCall = {
  key: string;
  name: string;
  kind: CallKind;
  detail: string | null;
  href: string | null;
  /** Ringkortet (bolagsinfo + manus) för samtal i ringkön. */
  card?: CallCardData;
};
export type SlotGroup = DaySlot & { capacity: number; calls: PlannedCall[]; isToday: boolean; isNow: boolean };

const addDays = (date: string, n: number) => {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * Fördela samtalen (redan i prioordning inom sin typ) på kommande ringtider.
 * Svar först, sedan sekvens och uppföljning, sist kalla. Passerade ringtider i dag räknas inte,
 * pågående räknas med tiden som är kvar. Letar högst 14 dagar framåt.
 */
export function distributeCalls(
  c: CallSlotConfig,
  calls: PlannedCall[],
  today: string,
  nowMinutes: number,
): { groups: SlotGroup[]; unplaced: PlannedCall[] } {
  const ordered = calls
    .map((call, i) => ({ call, i }))
    .sort((a, b) => KIND_ORDER[a.call.kind] - KIND_ORDER[b.call.kind] || a.i - b.i)
    .map((x) => x.call);

  const groups: SlotGroup[] = [];
  let next = 0;
  for (let d = 0; d < 14 && next < ordered.length; d++) {
    const date = addDays(today, d);
    for (const s of slotsForDate(c, date)) {
      const startMin = toMinutes(s.start);
      const endMin = toMinutes(s.end);
      if (d === 0 && endMin <= nowMinutes) continue;
      const from = d === 0 ? Math.max(startMin, nowMinutes) : startMin;
      const capacity = Math.max(Math.floor((endMin - from) / c.minutesPerCall), 0);
      const take = ordered.slice(next, next + capacity);
      next += take.length;
      groups.push({ ...s, capacity, calls: take, isToday: d === 0, isNow: d === 0 && startMin <= nowMinutes });
      if (next >= ordered.length) break;
    }
  }
  return { groups, unplaced: ordered.slice(next) };
}

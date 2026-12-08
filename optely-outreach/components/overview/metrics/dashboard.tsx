"use client";

import { motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Lightbulb, TrendingUp } from "lucide-react";

import { OfferBadge } from "@/components/offer/offer-badge";
import { isoWeek } from "@/lib/format";
import { CALL_OUTCOME_LABEL } from "@/lib/labels";
import {
  CHANNEL_COLOR,
  CHANNEL_LABEL,
  MIN_SAMPLE,
  REACHED,
  fmt,
  insights,
  pct,
  type Metrics,
} from "@/lib/metrics";
import { cn } from "@/lib/utils";

import { Bar, CountUp, Reveal } from "./anim";
import { MetricCard, TooLittle } from "./card";

const EASE = [0.16, 1, 0.3, 1] as const;

/* ------------------------------------------------------------------ KPI */

function Kpi({
  index,
  label,
  value,
  digits = 1,
  suffix,
  sub,
  enough = true,
}: {
  index: number;
  label: string;
  value: number;
  digits?: number;
  suffix?: string;
  sub: string;
  enough?: boolean;
}) {
  return (
    <Reveal index={index} className="rounded-lg border border-border bg-surface p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-2 font-mono text-3xl font-medium tracking-tight">
        <CountUp value={value} digits={digits} suffix={suffix} />
      </div>
      <div className={cn("mt-1.5 text-xs", enough ? "text-subtle" : "text-status-yellow")}>
        {enough ? sub : `För lite data (${sub})`}
      </div>
    </Reveal>
  );
}

/* --------------------------------------------------------------- Tratt */

const STAGES = [
  { key: "contacted", label: "Kontaktade" },
  { key: "replies", label: "Svar" },
  { key: "booked", label: "Möten" },
  { key: "won", label: "Kunder" },
] as const;

function Funnel({ m }: { m: Metrics }) {
  const rows = m.funnel;
  if (!rows.length) return <TooLittle text="Inga kontakter de senaste veckorna." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="h-8 text-left text-[11px] tracking-wide text-subtle uppercase">
            <th className="pr-3 font-medium">Kanal</th>
            {STAGES.map((s) => (
              <th key={s.key} className="px-2 font-medium">
                {s.label}
              </th>
            ))}
            <th className="pl-2 text-right font-medium">Möten / 100</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => {
            const color = CHANNEL_COLOR[r.channel] ?? "var(--subtle)";
            return (
              <tr key={r.channel} className={cn("border-t border-border", r.channel === "alla" && "font-medium")}>
                <td className="py-2.5 pr-3 whitespace-nowrap">
                  <span className="mr-2 inline-block size-2 rounded-full" style={{ backgroundColor: color }} />
                  {CHANNEL_LABEL[r.channel] ?? r.channel}
                </td>
                {STAGES.map((s, si) => {
                  const v = r[s.key];
                  const prev = si === 0 ? null : r[STAGES[si - 1].key];
                  return (
                    <td key={s.key} className="px-2 py-2.5 align-top">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono tabular-nums">
                          <CountUp value={v} />
                        </span>
                        {prev !== null && prev > 0 && (
                          <span className="text-[11px] text-subtle tabular-nums">{fmt(pct(v, prev), 0)} %</span>
                        )}
                      </div>
                      <Bar value={pct(v, r.contacted)} color={color} delay={0.1 + ri * 0.05 + si * 0.08} className="mt-1" height="h-1.5" />
                    </td>
                  );
                })}
                <td className="py-2.5 pl-2 text-right font-mono tabular-nums">
                  {r.contacted >= MIN_SAMPLE ? fmt(pct(r.booked, r.contacted)) : <span className="text-subtle">–</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-subtle">
        Procenten visar hur många som går vidare från steget före. Möten / 100 visas från {MIN_SAMPLE} kontakter.
      </p>
    </div>
  );
}

/* ------------------------------------------------------- Vecka för vecka */

function WeeklyChart({ m }: { m: Metrics }) {
  const reduce = useReducedMotion();
  const channels = ["alla", ...m.funnel.filter((f) => f.channel !== "alla" && f.contacted > 0).slice(0, 3).map((f) => f.channel)];
  const get = (week: string, ch: string) => m.weekly.find((w) => w.week === week && w.channel === ch);
  const contacted = m.weekList.map((w) => get(w, "alla")?.contacted ?? 0);
  const maxContacted = Math.max(1, ...contacted);

  const series = channels.map((ch) => ({
    ch,
    points: m.weekList.map((w, i) => {
      const r = get(w, ch);
      return r && r.contacted > 0 ? { i, v: pct(r.booked, r.contacted), r } : null;
    }),
  }));
  const maxRate = Math.max(5, ...series.flatMap((s) => s.points.map((p) => p?.v ?? 0)));

  if (contacted.every((c) => c === 0)) return <TooLittle text="Inga kontakter de senaste veckorna." />;

  const W = 640;
  const H = 220;
  const pad = { l: 34, r: 12, t: 12, b: 28 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (iw * (i + 0.5)) / m.weekList.length;
  const y = (v: number) => pad.t + ih - (ih * v) / maxRate;
  const bw = (iw / m.weekList.length) * 0.5;
  const ticks = [0, maxRate / 2, maxRate];

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block max-h-[300px] w-full" role="img" aria-label="Möten per 100 kontakter vecka för vecka">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray="3 3" />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" className="fill-subtle text-[10px]">
              {fmt(t, 0)}
            </text>
          </g>
        ))}
        {contacted.map((c, i) => {
          const h = (ih * c) / maxContacted;
          return (
            <motion.rect
              key={m.weekList[i]}
              x={x(i) - bw / 2}
              width={bw}
              rx={3}
              fill="var(--surface-2)"
              initial={reduce ? false : { height: 0, y: pad.t + ih }}
              whileInView={{ height: h, y: pad.t + ih - h }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: i * 0.05, ease: EASE }}
            >
              <title>{`v. ${isoWeek(m.weekList[i])}: ${c} kontaktade`}</title>
            </motion.rect>
          );
        })}
        {series.map((s, si) => {
          const pts = s.points.filter((p): p is NonNullable<typeof p> => p !== null);
          if (pts.length === 0) return null;
          const d = pts.map((p, k) => `${k === 0 ? "M" : "L"}${x(p.i)},${y(p.v)}`).join(" ");
          const color = CHANNEL_COLOR[s.ch] ?? "var(--subtle)";
          return (
            <g key={s.ch}>
              <motion.path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={s.ch === "alla" ? 2.5 : 1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduce ? false : { pathLength: 0 }}
                whileInView={{ pathLength: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, delay: 0.3 + si * 0.15, ease: EASE }}
              />
              {pts.map((p) => (
                <motion.circle
                  key={p.i}
                  cx={x(p.i)}
                  cy={y(p.v)}
                  r={s.ch === "alla" ? 3.5 : 2.75}
                  fill="var(--surface)"
                  stroke={color}
                  strokeWidth={2}
                  initial={reduce ? false : { scale: 0 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.5 + si * 0.15 + p.i * 0.06 }}
                >
                  <title>{`${CHANNEL_LABEL[s.ch] ?? s.ch}, v. ${isoWeek(m.weekList[p.i])}: ${fmt(p.v)} per 100 (${p.r.booked} möten av ${p.r.contacted})`}</title>
                </motion.circle>
              ))}
            </g>
          );
        })}
        {m.weekList.map((w, i) => (
          <text key={w} x={x(i)} y={H - 8} textAnchor="middle" className="fill-subtle text-[10px]">
            v.{isoWeek(w)}
          </text>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.filter((s) => s.points.some(Boolean)).map((s) => (
          <span key={s.ch} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded" style={{ backgroundColor: CHANNEL_COLOR[s.ch] }} />
            {CHANNEL_LABEL[s.ch] ?? s.ch}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm bg-surface-2" /> Kontaktade (staplar)
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------ Värmekarta samtal */

const DAYS = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];

function CallHeat({ m }: { m: Metrics }) {
  const reduce = useReducedMotion();
  const cells = m.call_heat;
  const total = cells.reduce((s, c) => s + c.calls, 0);
  if (total === 0) return <TooLittle text="Inga samtal loggade de senaste veckorna." />;

  const hoursWithData = cells.map((c) => c.hour);
  const hMin = Math.min(8, ...hoursWithData);
  const hMax = Math.max(17, ...hoursWithData);
  const hours = Array.from({ length: hMax - hMin + 1 }, (_, i) => hMin + i);
  const days = [1, 2, 3, 4, 5, ...(cells.some((c) => c.dow >= 6) ? [6, 7] : [])];
  const at = (d: number, h: number) => cells.find((c) => c.dow === d && c.hour === h);
  const reached = cells.reduce((s, c) => s + c.reached, 0);

  return (
    <div>
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[520px] gap-1"
          style={{ gridTemplateColumns: `2.5rem repeat(${hours.length}, minmax(0, 1fr))` }}
        >
          <div />
          {hours.map((h) => (
            <div key={h} className="text-center text-[10px] text-subtle">
              {h}
            </div>
          ))}
          {days.map((d, di) => (
            <div key={d} className="contents">
              <div className="flex items-center text-[11px] text-muted-foreground">{DAYS[d - 1]}</div>
              {hours.map((h, hi) => {
                const c = at(d, h);
                const rate = c ? c.reached / c.calls : 0;
                return (
                  <motion.div
                    key={h}
                    title={c ? `${DAYS[d - 1]} kl ${h}–${h + 1}: ${c.reached} nådda av ${c.calls} samtal` : `${DAYS[d - 1]} kl ${h}: inga samtal`}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded text-[10px] font-medium tabular-nums",
                      c ? "text-foreground" : "bg-surface-2/60",
                    )}
                    style={
                      c
                        ? { backgroundColor: `color-mix(in srgb, var(--status-green) ${Math.round(12 + rate * 70)}%, transparent)` }
                        : undefined
                    }
                    initial={reduce ? false : { opacity: 0, scale: 0.6 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.35, delay: (di * hours.length + hi) * 0.008 }}
                  >
                    {c ? (c.calls >= 3 ? `${Math.round(rate * 100)}` : "·") : ""}
                  </motion.div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Totalt <span className="font-mono">{reached}</span> nådda av <span className="font-mono">{total}</span> samtal (
        {fmt(pct(reached, total), 0)} %). Talet i rutan är andelen som svarade i procent, från 3 samtal.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------- Utfall */

const OUTCOME_COLOR: Record<string, string> = {
  meeting_booked: "var(--status-green)",
  interested: "#16a34a",
  send_info: "var(--status-blue)",
  callback: "#0ea5e9",
  not_now: "var(--status-yellow)",
  no_need: "var(--status-red)",
  not_interested: "#ef4444",
  wrong_person: "#a855f7",
  do_not_call: "#7f1d1d",
  voicemail: "#9ca3af",
  no_answer: "#d1d5db",
};

function Outcomes({ m }: { m: Metrics }) {
  const reduce = useReducedMotion();
  const offers = [...new Set(m.outcomes.map((o) => o.offer))];
  const reachedOnly = m.outcomes.filter((o) => REACHED(o.outcome));
  if (reachedOnly.length === 0) return <TooLittle text="Inga samtal där du nådde någon än." />;

  return (
    <div className="space-y-5">
      {offers.map((offer) => {
        const rows = reachedOnly.filter((o) => o.offer === offer).sort((a, b) => b.n - a.n);
        const total = rows.reduce((s, r) => s + r.n, 0);
        if (!total) return null;
        return (
          <div key={offer}>
            <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
              <OfferBadge offer={offer as "optely" | "sba"} /> {total} samtal där du nådde någon
            </div>
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-surface-2">
              {rows.map((r, i) => (
                <motion.div
                  key={r.outcome}
                  title={`${CALL_OUTCOME_LABEL[r.outcome] ?? r.outcome}: ${r.n}`}
                  style={{ backgroundColor: OUTCOME_COLOR[r.outcome] ?? "var(--subtle)" }}
                  initial={reduce ? false : { width: 0 }}
                  whileInView={{ width: `${pct(r.n, total)}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, delay: 0.1 + i * 0.07, ease: EASE }}
                />
              ))}
            </div>
            <ul className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
              {rows.map((r) => (
                <li key={r.outcome} className="flex items-center gap-2">
                  <span className="inline-block size-2 shrink-0 rounded-full" style={{ backgroundColor: OUTCOME_COLOR[r.outcome] }} />
                  <span className="flex-1 truncate">{CALL_OUTCOME_LABEL[r.outcome] ?? r.outcome}</span>
                  <span className="font-mono tabular-nums">{r.n}</span>
                  <span className="w-10 text-right font-mono text-subtle tabular-nums">{fmt(pct(r.n, total), 0)} %</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------- Kall e-post */

function EmailSteps({ m }: { m: Metrics }) {
  const steps = m.email_steps;
  if (!steps.length) return <TooLittle text="Inga kalla mejl skickade de senaste veckorna." />;
  const maxReply = Math.max(1, ...steps.map((s) => pct(s.replies, s.sent)));
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="h-8 text-left text-[11px] tracking-wide text-subtle uppercase">
          <th className="font-medium">Mejl</th>
          <th className="px-2 text-right font-medium">Skickade</th>
          <th className="px-2 font-medium">Svar</th>
          <th className="px-2 text-right font-medium">Studs</th>
          <th className="text-right font-medium">Avreg.</th>
        </tr>
      </thead>
      <tbody>
        {steps.map((s, i) => {
          const bounce = pct(s.bounced, s.sent);
          return (
            <tr key={s.step} className="border-t border-border">
              <td className="py-2.5">Mejl {s.step}</td>
              <td className="px-2 text-right font-mono tabular-nums">
                <CountUp value={s.sent} />
              </td>
              <td className="w-[40%] px-2">
                <div className="flex items-center gap-2">
                  <Bar value={(100 * pct(s.replies, s.sent)) / maxReply} color="var(--status-blue)" delay={0.15 + i * 0.1} />
                  <span className="w-20 shrink-0 text-right font-mono text-xs tabular-nums">
                    {s.replies} · {fmt(pct(s.replies, s.sent))} %
                  </span>
                </div>
              </td>
              <td className={cn("px-2 text-right font-mono tabular-nums", bounce > 3 && s.sent >= MIN_SAMPLE && "text-status-red")}>
                {fmt(bounce)} %
              </td>
              <td className="text-right font-mono tabular-nums">{s.unsubscribed}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* ----------------------------------------------------------- Branscher */

function Industries({ m }: { m: Metrics }) {
  const rows = m.industries;
  if (!rows.length) return <TooLittle text="Inga kontakter de senaste veckorna." />;
  const rate = (r: (typeof rows)[number]) => pct(r.booked, r.contacted);
  const maxRate = Math.max(1, ...rows.filter((r) => r.contacted >= 10).map(rate));
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="h-8 text-left text-[11px] tracking-wide text-subtle uppercase">
          <th className="font-medium">Bransch</th>
          <th className="px-2 text-right font-medium">Kontakt.</th>
          <th className="px-2 text-right font-medium">Möten</th>
          <th className="font-medium">Möten / 100</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.industry} className="border-t border-border">
            <td className="max-w-[10rem] truncate py-2" title={r.industry}>
              {r.industry}
            </td>
            <td className="px-2 text-right font-mono tabular-nums">{r.contacted}</td>
            <td className="px-2 text-right font-mono tabular-nums">{r.booked}</td>
            <td className="w-[38%]">
              <div className="flex items-center gap-2">
                <Bar value={(100 * rate(r)) / maxRate} color="var(--brand)" delay={0.1 + i * 0.05} />
                <span className={cn("w-10 shrink-0 text-right font-mono text-xs tabular-nums", r.contacted < 10 && "text-subtle")}>
                  {fmt(rate(r))}
                </span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------------------------------------------------------- Slutsatser */

function Insights({ m }: { m: Metrics }) {
  const list = insights(m);
  return (
    <Reveal index={0} className="rounded-lg border border-border bg-surface p-4">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
        <Lightbulb className="size-4 text-status-yellow" /> Slutsatser
      </h3>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          För lite data för att dra slutsatser än. De dyker upp här när du har kontaktat minst {MIN_SAMPLE} bolag per kanal och
          ringt minst 10 samtal per timme.
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((ins, i) => {
            const Icon = ins.tone === "warn" ? AlertTriangle : TrendingUp;
            return (
              <motion.li
                key={ins.text}
                className="flex gap-2 text-sm"
                initial={{ opacity: 0, x: -8 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.15 + i * 0.1 }}
              >
                <Icon
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    ins.tone === "warn" ? "text-status-red" : ins.tone === "good" ? "text-status-green" : "text-status-blue",
                  )}
                />
                <span>{ins.text}</span>
              </motion.li>
            );
          })}
        </ul>
      )}
    </Reveal>
  );
}

/* ------------------------------------------------------------- Helhet */

export function MetricsDashboard({ m }: { m: Metrics }) {
  const all = m.funnel.find((f) => f.channel === "alla") ?? { contacted: 0, replies: 0, booked: 0, won: 0 };
  const perHour = m.money.call_hours > 0 ? m.money.call_booked / m.money.call_hours : 0;
  const days = m.money.days_to_meeting;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi
          index={0}
          label="Möten per 100 kontakter"
          value={pct(all.booked, all.contacted)}
          sub={`${all.booked} möten av ${all.contacted} bolag`}
          enough={all.contacted >= MIN_SAMPLE}
        />
        <Kpi
          index={1}
          label="Svarsandel"
          value={pct(all.replies, all.contacted)}
          suffix=" %"
          digits={0}
          sub={`${all.replies} av ${all.contacted} svarade`}
          enough={all.contacted >= MIN_SAMPLE}
        />
        <Kpi
          index={2}
          label="Möten per ringtimme"
          value={perHour}
          sub={`${fmt(m.money.call_hours)} h ringt, ${m.money.call_booked} möten`}
          enough={m.money.call_hours >= 2}
        />
        <Kpi
          index={3}
          label="Dagar till möte (median)"
          value={days ?? 0}
          digits={0}
          sub={days === null ? "inga möten än" : "från första kontakt"}
          enough={days !== null}
        />
        <Kpi
          index={4}
          label="Vunnet"
          value={m.money.won_eur}
          digits={0}
          suffix=" €"
          sub={`${m.money.won_count} affärer · pipeline ${fmt(m.money.pipeline_eur, 0)} €`}
        />
      </div>

      <Insights m={m} />

      <MetricCard index={1} title="Tratten per kanal" hint={`Senaste ${m.weeks} veckorna. Var försvinner bolagen på vägen till kund?`}>
        <Funnel m={m} />
      </MetricCard>

      <MetricCard
        index={2}
        title="Möten per 100 kontakter, vecka för vecka"
        hint="Linjen ska gå uppåt när du ändrar något som fungerar. Staplarna är antal kontaktade."
      >
        <WeeklyChart m={m} />
      </MetricCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <MetricCard index={3} title="När du når folk" hint="Andel samtal där någon svarade, per veckodag och timme. Lägg ringtiderna där det är grönast.">
          <CallHeat m={m} />
        </MetricCard>
        <MetricCard index={4} title="Vad de säger i telefon" hint="Utfall när du nådde någon. Mycket ”inget behov” = ändra manus, mycket ”inte nu” = timing.">
          <Outcomes m={m} />
        </MetricCard>
        <MetricCard index={5} title="Kall e-post per mejl" hint="Vilket mejl får svar, och är listan ren? Studs över 3 % skadar inkorgarna.">
          <EmailSteps m={m} />
        </MetricCard>
        <MetricCard index={6} title="Branscher" hint="Vilka branscher bokar möten. Gråa siffror har under 10 kontakter.">
          <Industries m={m} />
        </MetricCard>
      </div>
    </div>
  );
}

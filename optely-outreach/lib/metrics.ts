/** Nyckeltal för Översikt (overview_metrics i SQL 0026). Delas av server och klient. */

export type FunnelRow = { channel: string; contacted: number; replies: number; booked: number; won: number };
export type WeeklyRow = { week: string; channel: string; contacted: number; booked: number; replies: number };
export type HeatCell = { dow: number; hour: number; calls: number; reached: number };
export type OutcomeRow = { offer: string; outcome: string; n: number };
export type EmailStep = { step: number; sent: number; bounced: number; replies: number; unsubscribed: number };
export type IndustryRow = { industry: string; contacted: number; booked: number; won: number };
export type Money = {
  won_eur: number;
  won_count: number;
  pipeline_eur: number;
  pipeline_count: number;
  call_hours: number;
  call_booked: number;
  days_to_meeting: number | null;
  meetings_held: number;
  meetings_no_show: number;
};

export type Metrics = {
  from: string;
  weeks: number;
  weekList: string[];
  funnel: FunnelRow[];
  weekly: WeeklyRow[];
  call_heat: HeatCell[];
  outcomes: OutcomeRow[];
  email_steps: EmailStep[];
  industries: IndustryRow[];
  money: Money;
};

/** Under så här många kontakter visas "för lite data" i stället för en andel. */
export const MIN_SAMPLE = 20;

export const pct = (part: number, whole: number) => (whole > 0 ? (100 * part) / whole : 0);

export const fmt = (n: number, digits = 1) =>
  n.toLocaleString("sv-FI", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export const CHANNEL_LABEL: Record<string, string> = {
  alla: "Alla kanaler",
  samtal: "Samtal",
  "e-post": "Kall e-post",
  linkedin: "LinkedIn",
  sms: "SMS",
  partner: "Partner",
  okänd: "Okänd kanal",
};

export const CHANNEL_COLOR: Record<string, string> = {
  alla: "var(--foreground)",
  samtal: "var(--status-green)",
  "e-post": "var(--status-blue)",
  linkedin: "#7c3aed",
  sms: "var(--status-yellow)",
  partner: "#db2777",
  okänd: "var(--subtle)",
};

export const REACHED = (outcome: string) => outcome !== "no_answer" && outcome !== "voicemail";

export type Insight = { tone: "good" | "warn" | "info"; text: string };

/** Slutsatser som bara dras när underlaget räcker. */
export function insights(m: Metrics): Insight[] {
  const out: Insight[] = [];

  // Kanal
  const channels = m.funnel.filter((f) => f.channel !== "alla" && f.contacted >= MIN_SAMPLE);
  if (channels.length >= 2) {
    const sorted = [...channels].sort((a, b) => b.booked / b.contacted - a.booked / a.contacted);
    const [best, worst] = [sorted[0], sorted[sorted.length - 1]];
    out.push({
      tone: "good",
      text: `${CHANNEL_LABEL[best.channel] ?? best.channel} ger ${fmt(pct(best.booked, best.contacted))} möten per 100 kontakter, ${(
        CHANNEL_LABEL[worst.channel] ?? worst.channel
      ).toLowerCase()} ${fmt(pct(worst.booked, worst.contacted))}. Lägg mer av tiden på ${(CHANNEL_LABEL[best.channel] ?? best.channel).toLowerCase()}.`,
    });
  }

  // Ringtid
  const byHour = new Map<number, { calls: number; reached: number }>();
  for (const c of m.call_heat) {
    const h = byHour.get(c.hour) ?? { calls: 0, reached: 0 };
    h.calls += c.calls;
    h.reached += c.reached;
    byHour.set(c.hour, h);
  }
  const hours = [...byHour.entries()].filter(([, v]) => v.calls >= 10);
  if (hours.length >= 2) {
    hours.sort((a, b) => b[1].reached / b[1].calls - a[1].reached / a[1].calls);
    const [hBest, vBest] = hours[0];
    const [hWorst, vWorst] = hours[hours.length - 1];
    out.push({
      tone: "info",
      text: `Du når ${fmt(pct(vBest.reached, vBest.calls), 0)} % kl ${hBest}–${hBest + 1} men bara ${fmt(
        pct(vWorst.reached, vWorst.calls),
        0,
      )} % kl ${hWorst}–${hWorst + 1}. Lägg ringtiderna runt kl ${hBest}.`,
    });
  }

  // Utfall
  const reached = m.outcomes.filter((o) => REACHED(o.outcome));
  const total = reached.reduce((s, o) => s + o.n, 0);
  if (total >= 15) {
    const n = (k: string) => reached.filter((o) => o.outcome === k).reduce((s, o) => s + o.n, 0);
    const noNeed = pct(n("no_need") + n("not_interested"), total);
    const notNow = pct(n("not_now") + n("callback"), total);
    if (noNeed >= 40) {
      out.push({ tone: "warn", text: `${fmt(noNeed, 0)} % av dem du når säger att de inte har behov. Det tyder på öppningen i manuset eller fel målgrupp, inte på timing.` });
    } else if (notNow >= 40) {
      out.push({ tone: "info", text: `${fmt(notNow, 0)} % säger "inte nu" eller "ring senare". Behovet finns, så följ upp dem i stället för att släppa dem.` });
    }
  }

  // Kall e-post
  const sent = m.email_steps.reduce((s, e) => s + e.sent, 0);
  const bounced = m.email_steps.reduce((s, e) => s + e.bounced, 0);
  if (sent >= 50 && pct(bounced, sent) > 3) {
    out.push({ tone: "warn", text: `${fmt(pct(bounced, sent))} % av mejlen studsar (gränsen är 3 %). Rensa listan innan nästa export, annars skadas inkorgarna.` });
  }
  const steps = m.email_steps.filter((e) => e.sent >= MIN_SAMPLE);
  if (steps.length >= 2) {
    const best = [...steps].sort((a, b) => b.replies / b.sent - a.replies / a.sent)[0];
    out.push({ tone: "info", text: `Mejl ${best.step} får flest svar (${fmt(pct(best.replies, best.sent))} %). Det är den texten som fungerar bäst att bygga vidare på.` });
  }

  // Bransch
  const ind = m.industries.filter((i) => i.contacted >= 10 && i.industry !== "Okänd bransch");
  if (ind.length >= 2) {
    const best = [...ind].sort((a, b) => b.booked / b.contacted - a.booked / a.contacted)[0];
    if (best.booked > 0) {
      out.push({ tone: "good", text: `${best.industry} bokar ${fmt(pct(best.booked, best.contacted))} möten per 100 kontakter, bäst av branscherna. Ring dem först.` });
    }
  }

  // Uteblivna möten
  const held = m.money.meetings_held + m.money.meetings_no_show;
  if (held >= 5 && pct(m.money.meetings_no_show, held) >= 20) {
    out.push({ tone: "warn", text: `${fmt(pct(m.money.meetings_no_show, held), 0)} % av mötena uteblir. Skicka en påminnelse dagen före.` });
  }

  return out;
}

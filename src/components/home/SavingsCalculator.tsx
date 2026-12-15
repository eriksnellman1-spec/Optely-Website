"use client";

import { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Check } from "lucide-react";
import ScrollReveal from "@/components/shared/ScrollReveal";
import { track } from "@/lib/track";

const WEEKS_PER_YEAR = 46;

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix: string;
  onChange: (v: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-4 font-dm text-[15px] text-ink">
        <span>{label}</span>
        <span className="font-display text-2xl font-semibold tabular-nums tracking-tight">
          {value}
          <span className="ml-1 text-base font-medium text-muted">{suffix}</span>
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full accent-accent"
        style={{ background: `linear-gradient(to right, #2443E6 ${pct}%, #E5E3DC ${pct}%)` }}
      />
    </label>
  );
}

export default function SavingsCalculator() {
  const t = useTranslations("home.calc");
  const locale = useLocale();
  const [people, setPeople] = useState(2);
  const [hours, setHours] = useState(5);
  const [rate, setRate] = useState(35);
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const interacted = useRef(false);

  const fmt = useMemo(
    () => new Intl.NumberFormat(locale === "en" ? "en-IE" : locale === "fi" ? "fi-FI" : "sv-FI", { maximumFractionDigits: 0 }),
    [locale]
  );
  const yearlyHours = people * hours * WEEKS_PER_YEAR;
  const yearlyCost = yearlyHours * rate;

  const change = (setter: (v: number) => void) => (v: number) => {
    if (!interacted.current) {
      interacted.current = true;
      track("calculator_used");
    }
    setter(v);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "calculator",
          email,
          company,
          locale,
          people,
          hours,
          rate,
          yearlyHours,
          yearlyCost,
        }),
      });
      if (!res.ok) throw new Error();
      setStatus("success");
      track("lead_calculator", { yearlyCost });
    } catch {
      setStatus("error");
    }
  };

  return (
    <section id="kalkylator" className="scroll-mt-24 bg-surface px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal className="mb-12 max-w-3xl">
          <p className="mb-4 font-dm text-sm font-semibold uppercase tracking-[0.14em] text-accent">{t("eyebrow")}</p>
          <h2 className="text-balance font-display text-3xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-4xl md:text-5xl">
            {t("title")}
          </h2>
          <p className="mt-5 font-dm text-lg text-muted">{t("sub")}</p>
        </ScrollReveal>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-8 rounded-3xl border border-border bg-bg p-8">
            <Slider label={t("people")} value={people} min={1} max={20} suffix="" onChange={change(setPeople)} />
            <Slider label={t("hours")} value={hours} min={1} max={20} suffix="h" onChange={change(setHours)} />
            <Slider label={t("rate")} value={rate} min={20} max={80} step={5} suffix="€" onChange={change(setRate)} />
            <p className="font-dm text-sm text-muted">{t("weeks_note")}</p>
          </div>

          <div className="flex flex-col rounded-3xl bg-ink p-8 text-white">
            <p className="font-dm text-white/70">{t("result_label")}</p>
            <p className="mt-2 font-display text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl" aria-live="polite">
              {fmt.format(yearlyCost)} €
              <span className="ml-2 text-xl font-medium text-white/60">{t("per_year")}</span>
            </p>
            <p className="mt-2 font-dm text-white/70">
              {fmt.format(yearlyHours)} {t("hours_label")}
            </p>
            <div className="mt-6 rounded-2xl bg-white/[0.08] p-5">
              <p className="font-dm text-sm text-white/70">{t("half_label")}</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-[#9DB0FF]">
                {fmt.format(yearlyCost / 2)} € {t("per_year")}
              </p>
            </div>

            <div className="mt-8 border-t border-white/10 pt-8">
              {status === "success" ? (
                <p className="flex items-center gap-3 font-dm text-lg">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-success">
                    <Check size={16} />
                  </span>
                  {t("lead_success")}
                </p>
              ) : (
                <form onSubmit={submit}>
                  <p className="font-display text-xl font-semibold">{t("lead_title")}</p>
                  <p className="mt-2 font-dm text-sm text-white/70">{t("lead_sub")}</p>
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t("lead_email")}
                      aria-label={t("lead_email")}
                      className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/[0.06] px-5 py-3.5 font-dm text-white placeholder-white/50 outline-none focus:border-[#9DB0FF]"
                    />
                    <input
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder={t("lead_company")}
                      aria-label={t("lead_company")}
                      className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/[0.06] px-5 py-3.5 font-dm text-white placeholder-white/50 outline-none focus:border-[#9DB0FF]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 font-dm font-semibold text-white transition hover:bg-[#3d5bff] disabled:opacity-60"
                  >
                    {status === "loading" ? t("lead_sending") : t("lead_submit")}
                    <ArrowRight size={16} />
                  </button>
                  {status === "error" && <p className="mt-3 font-dm text-sm text-[#FFB4A2]">{t("lead_error")}</p>}
                  <p className="mt-3 font-dm text-xs text-white/50">{t("lead_privacy")}</p>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

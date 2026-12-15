import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Check, ShoppingCart, Database, Calculator, FileSpreadsheet } from "lucide-react";
import TrackedLink from "@/components/shared/TrackedLink";

// CSS entrance animation (see globals.css), delay in seconds
const fade = (delay: number) => ({ style: { animationDelay: `${delay}s` } });

function FlowCard() {
  const t = useTranslations("home.hero");
  const steps = [
    { icon: ShoppingCart, label: t("flow_1") },
    { icon: Database, label: t("flow_2") },
    { icon: Calculator, label: t("flow_3") },
    { icon: FileSpreadsheet, label: t("flow_4") },
  ];
  return (
    <div className="relative rounded-3xl border border-border bg-surface p-6 shadow-lift sm:p-8">
      <div className="mb-6 flex items-center justify-between">
        <p className="font-dm text-sm font-semibold text-ink">{t("flow_title")}</p>
        <span className="rounded-full bg-accent-soft px-3 py-1 font-dm text-xs font-semibold text-accent">
          {t("flow_badge")}
        </span>
      </div>
      <ol className="relative flex flex-col gap-3">
        <span className="absolute bottom-6 left-[19px] top-6 w-px bg-border" aria-hidden />
        {steps.map((s, i) => (
          <li
            key={s.label}
            style={{ animationDelay: `${0.5 + i * 0.35}s` }}
            className="fade-up relative flex items-center gap-4 rounded-2xl border border-border bg-bg px-3 py-3"
          >
            <span className="relative z-10 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-surface text-accent shadow-card">
              <s.icon size={18} />
            </span>
            <span className="font-dm text-[15px] text-ink">{s.label}</span>
            <span
              style={{ animationDelay: `${0.75 + i * 0.35}s` }}
              className="pop ml-auto flex h-6 w-6 items-center justify-center rounded-full bg-success/10 text-success"
            >
              <Check size={14} strokeWidth={3} />
            </span>
          </li>
        ))}
      </ol>
      <div
        style={{ animationDelay: "2.1s" }}
        className="fade-up mt-5 rounded-2xl bg-ink px-4 py-3 text-center font-dm text-sm font-semibold text-white"
      >
        {t("flow_done")}
      </div>
    </div>
  );
}

export default function Hero() {
  const t = useTranslations("home.hero");
  const locale = useLocale();
  const prefix = locale === "sv" ? "" : `/${locale}`;

  return (
    <section className="relative overflow-hidden px-6 pb-20 pt-32 sm:pt-40">
      {/* Soft background accent */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full opacity-60 blur-3xl"
        style={{ background: "radial-gradient(circle, #DCE3FF 0%, rgba(250,250,247,0) 70%)" }}
      />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p {...fade(0)} className="fade-up mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 font-dm text-sm text-muted">
            <span className="h-2 w-2 rounded-full bg-success" />
            {t("eyebrow")}
          </p>
          <h1 className="text-balance font-display text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.03em] text-ink sm:text-6xl lg:text-7xl">
            {t("title_1")}{" "}
            <span className="font-serif text-[1.08em] font-normal italic tracking-normal text-accent">
              {t("title_accent")}
            </span>
          </h1>
          <p {...fade(0.1)} className="fade-up mt-7 max-w-xl font-dm text-lg leading-relaxed text-muted sm:text-xl">
            {t("sub")}
          </p>

          <div {...fade(0.2)} className="fade-up mt-10 flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex flex-col">
              <TrackedLink
                href="#boka"
                event="cta_book_call"
                location="hero"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent px-8 py-4 font-dm text-base font-semibold text-white shadow-glow-blue transition hover:-translate-y-0.5 hover:bg-[#1c37c4]"
              >
                {t("cta_primary")}
                <ArrowRight size={18} className="transition group-hover:translate-x-0.5" />
              </TrackedLink>
              <span className="mt-2 text-center font-dm text-sm text-muted">{t("cta_primary_note")}</span>
            </div>
            <TrackedLink
              href="#kalkylator"
              event="cta_calculator"
              location="hero"
              className="inline-flex items-center justify-center rounded-full border border-ink/15 bg-surface px-7 py-4 font-dm text-base font-medium text-ink transition hover:border-ink/40"
            >
              {t("cta_secondary")}
            </TrackedLink>
          </div>

          <TrackedLink
            href={`${prefix}/analys`}
            event="cta_analysis"
            location="hero"
            className="mt-6 inline-flex items-center gap-2 font-dm font-semibold text-accent hover:underline"
          >
            {t("cta_analysis")} <ArrowRight size={16} />
          </TrackedLink>

          <ul {...fade(0.3)} className="fade-up mt-10 flex flex-wrap gap-x-6 gap-y-3 font-dm text-sm text-ink">
            {[t("trust_1"), t("trust_2"), t("trust_3")].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check size={16} className="text-success" strokeWidth={2.5} />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div {...fade(0.2)} className="fade-up">
          <FlowCard />
        </div>
      </div>
    </section>
  );
}

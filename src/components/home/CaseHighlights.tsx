import { useLocale, useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import ScrollReveal from "@/components/shared/ScrollReveal";
import { SectionHeading } from "@/components/shared/Section";
import type { Locale } from "@/lib/servicePages";
import { caseStudies, caseStudyPath } from "@/lib/caseStudies";

const featured = [
  { id: "boat-dealer-margin", key: "c1" },
  { id: "metal-railing-templates", key: "c2" },
  { id: "ai-ad-reporting", key: "c3" },
] as const;

export default function CaseHighlights() {
  const t = useTranslations("home.cases");
  const locale = useLocale() as Locale;
  const prefix = locale === "sv" ? "" : `/${locale}`;

  return (
    <section className="px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />
          <a
            href={`${prefix}/cases`}
            className="mb-12 inline-flex items-center gap-2 font-dm font-semibold text-accent hover:underline"
          >
            {t("all")} <ArrowRight size={16} />
          </a>
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {featured.map((f, i) => {
            const study = caseStudies.find((c) => c.id === f.id);
            if (!study) return null;
            const c = study.content[locale];
            return (
              <ScrollReveal key={f.id} delay={i * 0.08}>
                <a
                  href={caseStudyPath(locale, study)}
                  className="group flex h-full flex-col rounded-3xl border border-border bg-surface p-8 transition hover:-translate-y-1 hover:shadow-lift"
                >
                  <div className="mb-8 rounded-2xl bg-ink p-6 text-white">
                    <div className="font-display text-3xl font-semibold tracking-tight">
                      {t(`${f.key}_metric`)}
                    </div>
                    <div className="mt-1 font-dm text-sm text-white/70">{t(`${f.key}_metric_label`)}</div>
                  </div>
                  <p className="font-dm text-sm font-semibold uppercase tracking-wider text-muted">
                    {t(`${f.key}_client`)}
                  </p>
                  <h3 className="mt-2 flex-1 font-display text-xl font-semibold leading-snug tracking-tight text-ink">
                    {c.h1}
                  </h3>
                  <span className="mt-6 inline-flex items-center gap-2 font-dm text-sm font-semibold text-accent">
                    {t("read")} <ArrowRight size={14} className="transition group-hover:translate-x-1" />
                  </span>
                </a>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

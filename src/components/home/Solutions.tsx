import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, Workflow, FileBarChart, MessageSquare, Compass } from "lucide-react";
import ScrollReveal from "@/components/shared/ScrollReveal";
import { SectionHeading } from "@/components/shared/Section";
import { type Locale, servicePages, servicePagePath } from "@/lib/servicePages";

// Each card links to the matching service landing page
const cards = [
  { key: "s1", icon: Workflow, service: "ai-automation" },
  { key: "s2", icon: FileBarChart, service: "ai-automation" },
  { key: "s3", icon: MessageSquare, service: "chatbot-for-foretag" },
  { key: "s4", icon: Compass, service: "ai-konsult" },
] as const;

export default function Solutions() {
  const t = useTranslations("home.solutions");
  const locale = useLocale() as Locale;

  const href = (svSlug: string) => {
    const page = servicePages.find((p) => p.content.sv.slug === svSlug);
    return page ? servicePagePath(locale, page) : "#";
  };

  return (
    <section className="bg-surface px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {cards.map((c, i) => (
            <ScrollReveal key={c.key} delay={i * 0.06}>
              <a
                href={href(c.service)}
                className="group flex h-full flex-col rounded-2xl border border-border bg-bg p-8 transition hover:-translate-y-1 hover:border-accent/40 hover:shadow-lift"
              >
                <div className="mb-6 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <c.icon size={22} />
                  </span>
                  <ArrowUpRight size={20} className="text-muted transition group-hover:text-accent" />
                </div>
                <h3 className="font-display text-2xl font-semibold tracking-tight text-ink">
                  {t(`${c.key}_title`)}
                </h3>
                <p className="mt-3 flex-1 font-dm leading-relaxed text-muted">{t(`${c.key}_desc`)}</p>
                <p className="mt-6 font-dm text-sm font-medium text-ink/70">{t(`${c.key}_example`)}</p>
              </a>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

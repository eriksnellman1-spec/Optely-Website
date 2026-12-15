import CtaBand from "@/components/shared/CtaBand";
import { ArrowRight } from "lucide-react";
import GlassCard from "@/components/shared/GlassCard";
import { SITE_URL } from "@/lib/seo";
import type { Locale } from "@/lib/servicePages";
import { type CaseStudy, caseStudyLabels, caseStudyPath } from "@/lib/caseStudies";

const translatedLabel: Record<Locale, string> = {
  sv: "översatt",
  fi: "käännös ruotsista",
  en: "translated from Swedish",
};

export default async function CaseStudyView({
  locale,
  study,
}: {
  locale: Locale;
  study: CaseStudy;
}) {
  const c = study.content[locale];

  const schema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: c.h1,
    description: c.metaDescription,
    inLanguage: locale,
    url: `${SITE_URL}${caseStudyPath(locale, study)}`,
    author: { "@type": "Organization", name: "Optely", url: SITE_URL },
    publisher: { "@type": "Organization", name: "Optely", url: SITE_URL },
  };

  return (
    <div className="min-h-screen bg-bg px-6 pt-28">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <article className="mx-auto max-w-3xl">
        <div className="mb-4 text-center font-mono text-xs uppercase tracking-widest text-accent-light">
          {caseStudyLabels[locale].label}
        </div>
        <h1 className="mb-6 text-center font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          {c.h1}
        </h1>
        <p className="mb-16 text-center font-dm text-lg leading-relaxed text-muted">{c.intro}</p>

        {c.quote && (
          <figure className="mb-16 border-l-2 border-accent pl-6">
            <blockquote className="font-dm text-xl italic leading-relaxed text-ink">
              “{c.quote.text}”
            </blockquote>
            <figcaption className="mt-3 font-mono text-sm text-muted">
              — {c.quote.author}
              {c.quote.translated && ` (${translatedLabel[locale]})`}
            </figcaption>
          </figure>
        )}

        <div className="mb-16 flex flex-col gap-6">
          {c.sections.map((section, i) => (
            <GlassCard key={section.title} delay={i * 0.08} hover={false} className="p-8">
              <h2 className="mb-4 font-display text-2xl font-semibold tracking-tight text-ink">{section.title}</h2>
              {section.text && (
                <p className="font-dm leading-relaxed text-muted">{section.text}</p>
              )}
              {section.items && (
                <ul className="mt-4 flex flex-col gap-3">
                  {section.items.map((item) => (
                    <li key={item} className="flex items-start gap-2 font-dm text-muted">
                      <ArrowRight size={14} className="mt-1.5 flex-shrink-0 text-accent" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </GlassCard>
          ))}
        </div>

      </article>
      <div className="mt-8 -mx-6">
        <CtaBand location="case_study" />
      </div>
    </div>
  );
}

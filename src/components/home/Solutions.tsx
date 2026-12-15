import { useLocale, useTranslations } from "next-intl";
import { type Locale, servicePages, servicePagePath } from "@/lib/servicePages";

// Each line links to the matching service landing page
const items = [
  { key: "s1", service: "ai-automation" },
  { key: "s2", service: "ai-automation" },
  { key: "s3", service: "chatbot-for-foretag" },
  { key: "s4", service: "ai-konsult" },
] as const;

/** What I build, as a plain list of four lines rather than a card grid. */
export default function Solutions() {
  const t = useTranslations("home.solutions");
  const locale = useLocale() as Locale;
  const href = (svSlug: string) => {
    const page = servicePages.find((p) => p.content.sv.slug === svSlug);
    return page ? servicePagePath(locale, page) : "#";
  };

  return (
    <section className="px-6 py-24">
      <div className="mx-auto max-w-5xl">
        <h2 className="max-w-3xl text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.025em] text-ink sm:text-5xl">
          {t("title")}
        </h2>
        <ul className="mt-14 border-t-2 border-ink">
          {items.map((c) => (
            <li key={c.key} className="border-b border-border">
              <a href={href(c.service)} className="group grid gap-2 py-7 md:grid-cols-[1fr_1.2fr] md:gap-10">
                <span className="text-2xl font-semibold leading-snug tracking-tight text-ink decoration-accent decoration-2 underline-offset-4 group-hover:underline">
                  {t(`${c.key}_title`)}
                </span>
                <span className="leading-relaxed text-muted">
                  {t(`${c.key}_desc`)} <span className="text-ink/70">{t(`${c.key}_example`)}.</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

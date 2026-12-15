import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/lib/servicePages";
import { caseStudies, caseStudyPath } from "@/lib/caseStudies";

const rows = [
  { id: "boat-dealer-margin", key: "c1" },
  { id: "metal-railing-templates", key: "c2" },
  { id: "ai-ad-reporting", key: "c3" },
] as const;

/** Real projects as before/after lines: what was done by hand, and what runs by itself now. */
export default function Ledger() {
  const t = useTranslations("home.ledger");
  const tc = useTranslations("home.cases");
  const locale = useLocale() as Locale;
  const prefix = locale === "sv" ? "" : `/${locale}`;

  return (
    <section className="bg-surface px-6 py-24">
      <div className="mx-auto max-w-5xl">
        <h2 className="max-w-3xl text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.025em] text-ink sm:text-5xl">
          {t("title")}
        </h2>
        <div className="mt-14 hidden grid-cols-[1fr_1fr] gap-10 pb-3 text-sm font-semibold md:grid md:pl-[13rem]">
          <span className="text-barn">{t("before")}</span>
          <span className="text-accent">{t("after")}</span>
        </div>
        <ul className="border-t-2 border-ink">
          {rows.map((r) => {
            const study = caseStudies.find((c) => c.id === r.id);
            return (
              <li key={r.id} className="grid gap-4 border-b border-border py-8 md:grid-cols-[12rem_1fr_1fr] md:gap-10">
                <div>
                  <p className="font-semibold text-ink">{tc(`${r.key}_client`)}</p>
                  {study && (
                    <a href={caseStudyPath(locale, study)} className="mt-1 inline-block text-sm text-accent underline underline-offset-4 hover:text-ink">
                      {t("read")}
                    </a>
                  )}
                </div>
                <p className="text-lg leading-snug text-muted">
                  <span className="mr-2 font-semibold text-barn md:hidden">{t("before")}:</span>
                  {t(`${r.key}_before`)}
                </p>
                <p className="text-lg font-medium leading-snug text-ink">
                  <span className="mr-2 font-semibold text-accent md:hidden">{t("after")}:</span>
                  {t(`${r.key}_after`)}
                </p>
              </li>
            );
          })}
        </ul>
        <a href={`${prefix}/cases`} className="mt-8 inline-block font-semibold text-accent underline decoration-2 underline-offset-4 hover:text-ink">
          {t("all")}
        </a>
      </div>
    </section>
  );
}

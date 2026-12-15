import { useLocale, useTranslations } from "next-intl";
import TrackedLink from "@/components/shared/TrackedLink";

/** Closing call to action for sub-pages: sends visitors to the booking calendar on the home page. */
export default function CtaBand({ location }: { location: string }) {
  const t = useTranslations("home");
  const locale = useLocale();
  const prefix = locale === "sv" ? "" : `/${locale}`;
  return (
    <section className="px-6 pb-24">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-sm bg-accent px-8 py-14 text-white sm:px-14 sm:py-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-balance font-display text-3xl font-semibold leading-[1.1] tracking-tight sm:text-4xl md:text-5xl">
              {t("final.title")}
            </h2>
            <p className="mt-5 max-w-xl text-lg text-white/80">{t("final.sub")}</p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <TrackedLink
              href={`${prefix}/#boka`}
              event="cta_book_call"
              location={location}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-white px-8 py-4 font-semibold text-ink transition hover:bg-lichen"
            >
              {t("hero.cta_primary")}
            </TrackedLink>
            <TrackedLink
              href={`${prefix}/#analys`}
              event="cta_analysis"
              location={location}
              className="inline-flex items-center justify-center rounded-md border border-white/40 px-8 py-4 font-medium text-white transition hover:border-white/50"
            >
              {t("final.try")}
            </TrackedLink>
          </div>
        </div>
      </div>
    </section>
  );
}

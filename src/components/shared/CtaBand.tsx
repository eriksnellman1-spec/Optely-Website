import { useLocale, useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import TrackedLink from "@/components/shared/TrackedLink";

/** Closing call to action for sub-pages: sends visitors to the booking calendar on the home page. */
export default function CtaBand({ location }: { location: string }) {
  const t = useTranslations("home");
  const locale = useLocale();
  const prefix = locale === "sv" ? "" : `/${locale}`;
  return (
    <section className="px-6 pb-24">
      <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-ink px-8 py-14 text-white sm:px-14 sm:py-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-balance font-display text-3xl font-semibold leading-[1.1] tracking-tight sm:text-4xl md:text-5xl">
              {t("final.title")}
            </h2>
            <p className="mt-5 max-w-xl font-dm text-lg text-white/70">{t("final.sub")}</p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <TrackedLink
              href={`${prefix}/#boka`}
              event="cta_book_call"
              location={location}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-8 py-4 font-dm font-semibold text-white transition hover:bg-[#3d5bff]"
            >
              {t("hero.cta_primary")} <ArrowRight size={18} />
            </TrackedLink>
            <TrackedLink
              href={`${prefix}/#kalkylator`}
              event="cta_calculator"
              location={location}
              className="inline-flex items-center justify-center rounded-full border border-white/20 px-8 py-4 font-dm font-medium text-white transition hover:border-white/50"
            >
              {t("hero.cta_secondary")}
            </TrackedLink>
          </div>
        </div>
      </div>
    </section>
  );
}

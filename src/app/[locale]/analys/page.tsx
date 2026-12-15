import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import Analyzer from "@/components/home/Analyzer";
import FinalCTA from "@/components/home/FinalCTA";
import { OG_IMAGE, localeNames, buildCanonical, buildAlternates } from "@/lib/seo";

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "home.analyzer" });
  const title = `${t("title")} | Optely`;
  const description = t("sub");
  return {
    title: t("title"),
    description,
    alternates: buildAlternates(locale, "/analys"),
    openGraph: {
      type: "website",
      locale: localeNames[locale] ?? "sv_SE",
      url: buildCanonical(locale, "/analys"),
      siteName: "Optely",
      title,
      description,
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: title }],
    },
  };
}

/** Free AI analysis: the visitor describes manual work and gets an automation proposal. */
function AnalysisContent() {
  const t = useTranslations("home.analyzer");
  return (
    <div className="min-h-screen bg-bg pt-28">
      <section className="px-6 pb-20 pt-8">
        <div className="mx-auto max-w-4xl">
          <p className="mb-4 font-dm text-sm font-semibold text-accent">{t("eyebrow")}</p>
          <h1 className="text-balance font-display text-5xl font-semibold leading-[1.02] tracking-tight text-ink md:text-6xl">
            {t("title")}
          </h1>
          <p className="mt-6 max-w-2xl font-dm text-lg leading-relaxed text-muted">{t("sub")}</p>
          <div className="mt-10 rounded-3xl border border-border bg-surface p-6 shadow-card sm:p-10">
            <Analyzer />
          </div>
        </div>
      </section>
      <FinalCTA />
    </div>
  );
}

export default function AnalysisPage() {
  return <AnalysisContent />;
}

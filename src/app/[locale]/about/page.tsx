import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import ScrollReveal from "@/components/shared/ScrollReveal";
import AboutErik from "@/components/home/AboutErik";
import CtaBand from "@/components/shared/CtaBand";
import { OG_IMAGE, localeNames, buildCanonical, buildAlternates } from "@/lib/seo";

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "about_page" });
  const title = `${t("title")} | Optely`;
  const description = t("sub");
  return {
    title: t("title"),
    description,
    alternates: buildAlternates(locale, "/about"),
    openGraph: {
      type: "website",
      locale: localeNames[locale] ?? "sv_SE",
      url: buildCanonical(locale, "/about"),
      siteName: "Optely",
      title,
      description,
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: title }],
    },
  };
}

function AboutContent() {
  const t = useTranslations("about_page");

  return (
    <div className="min-h-screen bg-bg pt-20">
      <AboutErik heading="h1" />

      <section className="px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <ScrollReveal>
            <h2 className="mb-10 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {t("values_title")}
            </h2>
          </ScrollReveal>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {(["1", "2", "3"] as const).map((n, i) => (
              <ScrollReveal key={n} delay={i * 0.06}>
                <div className="h-full rounded-3xl border border-border bg-surface p-8">
                  <span className="font-serif text-5xl italic leading-none text-accent">{n}</span>
                  <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-ink">
                    {t(`value${n}_title`)}
                  </h3>
                  <p className="mt-2 font-dm leading-relaxed text-muted">{t(`value${n}_desc`)}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <CtaBand location="about" />
    </div>
  );
}

export default function AboutPage() {
  return <AboutContent />;
}

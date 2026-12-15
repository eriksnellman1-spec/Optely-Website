import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { Check, ArrowRight } from "lucide-react";
import ScrollReveal from "@/components/shared/ScrollReveal";

export default function AboutErik({ heading = "h2" }: { heading?: "h1" | "h2" }) {
  const Heading = heading;
  const t = useTranslations("home.about");
  const locale = useLocale();
  const prefix = locale === "sv" ? "" : `/${locale}`;
  return (
    <section className="bg-surface px-6 py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <ScrollReveal>
          <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-[2rem] bg-accent-soft">
            <Image
              src="/erik.webp"
              alt="Erik Snellman"
              fill
              sizes="(min-width: 1024px) 384px, 90vw"
              className="object-cover"
            />
            <div className="absolute inset-x-4 bottom-4 flex items-center gap-3 rounded-2xl bg-surface/95 px-4 py-3 shadow-lift backdrop-blur">
              <Image src="/logo.webp" alt="Optely" width={36} height={36} className="rounded-lg" />
              <div>
                <p className="font-display text-base font-semibold tracking-tight text-ink">Erik Snellman</p>
                <p className="font-dm text-xs text-muted">Optely, Larsmo</p>
              </div>
            </div>
          </div>
        </ScrollReveal>
        <ScrollReveal delay={0.1}>
          <p className="mb-4 font-dm text-sm font-semibold uppercase tracking-[0.14em] text-accent">{t("eyebrow")}</p>
          <Heading className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{t("title")}</Heading>
          <p className="mt-6 font-dm text-lg leading-relaxed text-muted">{t("p1")}</p>
          <p className="mt-4 font-dm text-lg leading-relaxed text-muted">{t("p2")}</p>
          <ul className="mt-8 flex flex-col gap-3">
            {[t("point1"), t("point2"), t("point3")].map((p) => (
              <li key={p} className="flex items-center gap-3 font-dm text-ink">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success/10 text-success">
                  <Check size={14} strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
          {heading === "h2" && (
            <a href={`${prefix}/about`} className="mt-8 inline-flex items-center gap-2 font-dm font-semibold text-accent hover:underline">
              {t("cta")} <ArrowRight size={16} />
            </a>
          )}
        </ScrollReveal>
      </div>
    </section>
  );
}

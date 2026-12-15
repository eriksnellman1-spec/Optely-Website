import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";

/** Who builds it: a real photo, plain words. */
export default function AboutErik({ heading = "h2" }: { heading?: "h1" | "h2" }) {
  const Heading = heading;
  const t = useTranslations("home.about");
  const locale = useLocale();
  const prefix = locale === "sv" ? "" : `/${locale}`;
  return (
    <section className="px-6 py-24">
      <div className="mx-auto grid max-w-5xl items-start gap-12 md:grid-cols-[0.9fr_1.1fr]">
        <figure>
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm bg-surface-2">
            <Image src="/erik.webp" alt="Erik Snellman" fill sizes="(min-width: 768px) 420px, 90vw" className="object-cover" />
          </div>
          <figcaption className="mt-3 text-sm text-muted">Erik Snellman, Optely, Larsmo</figcaption>
        </figure>
        <div className="md:pt-4">
          <Heading className="text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.025em] text-ink sm:text-5xl">
            {t("title")}
          </Heading>
          <p className="mt-6 text-lg leading-relaxed text-ink/85">{t("p1")}</p>
          <p className="mt-4 text-lg leading-relaxed text-ink/85">{t("p2")}</p>
          <ul className="mt-8 flex flex-col gap-2 text-ink">
            {[t("point1"), t("point2"), t("point3")].map((p) => (
              <li key={p} className="border-l-2 border-accent pl-3">
                {p}
              </li>
            ))}
          </ul>
          {heading === "h2" && (
            <a href={`${prefix}/about`} className="mt-8 inline-block font-semibold text-accent underline decoration-2 underline-offset-4 hover:text-ink">
              {t("cta")}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

import { useTranslations } from "next-intl";
import ScrollReveal from "@/components/shared/ScrollReveal";

export default function Stats() {
  const t = useTranslations("home.stats");
  const items = [
    { value: t("s1_value"), label: t("s1_label") },
    { value: t("s2_value"), label: t("s2_label"), source: t("s2_source") },
    { value: t("s3_value"), label: t("s3_label") },
    { value: t("s4_value"), label: t("s4_label") },
  ];
  return (
    <section className="px-6 py-20">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-px overflow-hidden rounded-3xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item, i) => (
          <ScrollReveal key={item.value} delay={i * 0.06} className="bg-surface p-8">
            <div className="font-display text-4xl font-semibold tracking-tight text-ink md:text-5xl">
              {item.value}
            </div>
            <p className="mt-3 font-dm text-[15px] leading-relaxed text-muted">{item.label}</p>
            {item.source && (
              <p className="mt-2 font-dm text-xs text-muted/80">{t("source_label")}: {item.source}</p>
            )}
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

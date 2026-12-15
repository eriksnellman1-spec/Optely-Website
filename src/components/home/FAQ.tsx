import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import ScrollReveal from "@/components/shared/ScrollReveal";

export const FAQ_COUNT = 7;

export default function FAQ() {
  const t = useTranslations("faq");
  const h = useTranslations("home.faq");
  const items = Array.from({ length: FAQ_COUNT }, (_, i) => ({ q: t(`q${i + 1}`), a: t(`a${i + 1}`) }));

  return (
    <section className="px-6 py-24">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <ScrollReveal>
          <p className="mb-4 font-dm text-sm font-semibold uppercase tracking-[0.14em] text-accent">{h("eyebrow")}</p>
          <h2 className="font-display text-3xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-4xl md:text-5xl">
            {h("title")}
          </h2>
        </ScrollReveal>
        <div className="divide-y divide-border border-y border-border">
          {items.map((item) => (
            <details key={item.q} className="group py-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 font-display text-lg font-semibold tracking-tight text-ink [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus size={20} className="flex-shrink-0 text-accent transition group-open:rotate-45" />
              </summary>
              <p className="pb-5 pr-10 font-dm leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

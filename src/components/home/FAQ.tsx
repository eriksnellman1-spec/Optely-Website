import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";

export const FAQ_COUNT = 7;

export default function FAQ() {
  const t = useTranslations("faq");
  const h = useTranslations("home.faq");
  const items = Array.from({ length: FAQ_COUNT }, (_, i) => ({ q: t(`q${i + 1}`), a: t(`a${i + 1}`) }));

  return (
    <section className="bg-surface px-6 py-24">
      <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <h2 className="text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.025em] text-ink sm:text-5xl">
          {h("title")}
        </h2>
        <div className="divide-y divide-border border-y-2 border-ink">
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

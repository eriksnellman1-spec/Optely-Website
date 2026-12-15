import { useTranslations } from "next-intl";
import ScrollReveal from "@/components/shared/ScrollReveal";
import { SectionHeading } from "@/components/shared/Section";

export default function ProcessSteps() {
  const t = useTranslations("home.process");
  const steps = [1, 2, 3].map((n) => ({ title: t(`s${n}_title`), desc: t(`s${n}_desc`) }));
  return (
    <section className="px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />
        <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <ScrollReveal key={s.title} delay={i * 0.08}>
              <li className="relative h-full rounded-3xl border border-border bg-surface p-8">
                <span className="font-serif text-6xl italic leading-none text-accent">{i + 1}</span>
                <h3 className="mt-6 font-display text-2xl font-semibold tracking-tight text-ink">{s.title}</h3>
                <p className="mt-3 font-dm leading-relaxed text-muted">{s.desc}</p>
              </li>
            </ScrollReveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

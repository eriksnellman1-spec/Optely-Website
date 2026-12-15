import { useTranslations } from "next-intl";
import ScrollReveal from "@/components/shared/ScrollReveal";

export default function Testimonials() {
  const t = useTranslations("home.testimonials");
  const quotes = ["q1", "q2", "q3"].map((k) => ({
    text: t(k),
    author: t(`${k}_author`),
    company: t(`${k}_company`),
  }));
  return (
    <section className="bg-ink px-6 py-24 text-white">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal className="mb-12">
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
            {t("title")}
          </h2>
        </ScrollReveal>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {quotes.map((q, i) => (
            <ScrollReveal key={q.author} delay={i * 0.08}>
              <figure className="flex h-full flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-8">
                <div className="mb-5 font-serif text-6xl leading-none text-accent-soft/60">“</div>
                <blockquote className="flex-1 font-dm text-lg leading-relaxed text-white/90">{q.text}</blockquote>
                <figcaption className="mt-8 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 font-display font-semibold">
                    {q.author.charAt(0)}
                  </span>
                  <span>
                    <span className="block font-dm font-semibold">{q.author}</span>
                    <span className="block font-dm text-sm text-white/60">{q.company}</span>
                  </span>
                </figcaption>
              </figure>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

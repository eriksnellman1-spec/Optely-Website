import { useTranslations } from "next-intl";

/** One customer voice up front, two more beneath. Set on the deep fjärd colour. */
export default function Testimonials() {
  const t = useTranslations("home.testimonials");
  const quotes = ["q1", "q2", "q3"].map((k) => ({
    text: t(k),
    author: t(`${k}_author`),
    company: t(`${k}_company`),
  }));
  const [lead, ...rest] = quotes;
  return (
    <section className="bg-accent px-6 py-24 text-white">
      <div className="mx-auto max-w-5xl">
        <h2 className="sr-only">{t("title")}</h2>
        <figure>
          <blockquote className="max-w-4xl text-balance text-3xl font-medium leading-[1.2] tracking-[-0.015em] sm:text-[2.6rem]">
            “{lead.text}”
          </blockquote>
          <figcaption className="mt-8 text-lg">
            <span className="font-semibold">{lead.author}</span>
            <span className="text-white/70">, {lead.company}</span>
          </figcaption>
        </figure>
        <div className="mt-16 grid gap-10 border-t border-white/25 pt-10 md:grid-cols-2">
          {rest.map((q) => (
            <figure key={q.author}>
              <blockquote className="text-lg leading-relaxed text-white/90">“{q.text}”</blockquote>
              <figcaption className="mt-4">
                <span className="font-semibold">{q.author}</span>
                <span className="text-white/70">, {q.company}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

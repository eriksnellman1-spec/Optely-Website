import { useTranslations } from "next-intl";

/** A real sequence, so the steps are numbered. Laid out as one horizontal line on wide screens. */
export default function ProcessSteps() {
  const t = useTranslations("home.process");
  const steps = [1, 2, 3].map((n) => ({ title: t(`s${n}_title`), desc: t(`s${n}_desc`) }));
  return (
    <section className="px-6 py-24">
      <div className="mx-auto max-w-5xl">
        <h2 className="max-w-3xl text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.025em] text-ink sm:text-5xl">
          {t("title")}
        </h2>
        <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t-2 border-ink pt-5">
              <span className="text-5xl font-semibold leading-none tracking-tight text-accent">{i + 1}</span>
              <h3 className="mt-5 text-xl font-semibold leading-snug text-ink">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{s.desc}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

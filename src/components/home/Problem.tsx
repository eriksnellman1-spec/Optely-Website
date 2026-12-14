import { useTranslations } from "next-intl";
import { Copy, FileText, Calculator, Clock } from "lucide-react";
import ScrollReveal from "@/components/shared/ScrollReveal";
import { SectionHeading } from "@/components/shared/Section";

export default function Problem() {
  const t = useTranslations("home.problem");
  const items = [
    { icon: Copy, title: t("p1_title"), desc: t("p1_desc") },
    { icon: FileText, title: t("p2_title"), desc: t("p2_desc") },
    { icon: Calculator, title: t("p3_title"), desc: t("p3_desc") },
    { icon: Clock, title: t("p4_title"), desc: t("p4_desc") },
  ];
  return (
    <section className="px-6 py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {items.map((item, i) => (
            <ScrollReveal key={item.title} delay={i * 0.06}>
              <div className="flex h-full gap-5 rounded-2xl border border-border bg-surface p-7">
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-[#FFF1EC] text-[#D9480F]">
                  <item.icon size={20} />
                </span>
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-ink">{item.title}</h3>
                  <p className="mt-2 font-dm leading-relaxed text-muted">{item.desc}</p>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
        <ScrollReveal delay={0.2}>
          <p className="mx-auto mt-12 max-w-3xl text-balance text-center font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
            {t("conclusion")}
          </p>
        </ScrollReveal>
      </div>
    </section>
  );
}

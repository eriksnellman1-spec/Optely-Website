import { useTranslations } from "next-intl";
import Analyzer from "@/components/home/Analyzer";

const customers = [
  "OD Center",
  "MetallTek Wiklund",
  "Holmängs Trävaruhandel",
  "Weboksi",
  "Olea IT",
  "Tyre Center",
  "Ab Seamex Oy",
  "V-Lift",
];

/** The hero is the product: the visitor describes manual work and gets a proposal on the spot. */
export default function Hero() {
  const t = useTranslations("home.analyzer");
  return (
    <section id="analys" className="scroll-mt-16 px-6 pb-20 pt-32 sm:pt-40">
      <div className="mx-auto max-w-5xl">
        <h1 className="max-w-4xl text-balance text-[clamp(2.75rem,7.5vw,6.25rem)] font-semibold leading-[0.95] tracking-[-0.035em] text-ink">
          {t("title")}
        </h1>
        <p className="mt-7 max-w-2xl text-xl leading-relaxed text-muted">{t("sub")}</p>
        <div className="mt-12">
          <Analyzer />
        </div>
        <div className="mt-20 border-t border-border pt-6">
          <p className="text-sm text-muted">{t("proof")}</p>
          <p className="mt-2 text-lg leading-relaxed text-ink/70">{customers.join(", ")}</p>
        </div>
      </div>
    </section>
  );
}

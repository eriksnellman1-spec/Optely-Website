import { useTranslations } from "next-intl";

const logos = [
  "OD Center",
  "MetallTek Wiklund",
  "Holmängs Trävaruhandel",
  "Weboksi",
  "Olea IT",
  "Tyre Center",
  "Ab Seamex Oy",
  "V-Lift",
];

export default function TrustBar() {
  const t = useTranslations("home.trust");

  return (
    <section className="border-y border-border bg-surface py-10">
      <p className="mb-6 text-center font-dm text-sm text-muted">{t("title")}</p>
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-16 bg-gradient-to-r from-surface to-transparent sm:w-32" />
        <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-16 bg-gradient-to-l from-surface to-transparent sm:w-32" />
        <div className="flex w-max animate-marquee whitespace-nowrap">
          {[...logos, ...logos].map((name, i) => (
            <span
              key={i}
              aria-hidden={i >= logos.length}
              className="pr-16 font-display text-xl font-semibold tracking-tight text-ink/35"
            >
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

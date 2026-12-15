import { ReactNode } from "react";
import ScrollReveal from "@/components/shared/ScrollReveal";

/** Standard section heading: small eyebrow, big title, optional sub. */
export function SectionHeading({
  eyebrow,
  title,
  sub,
  center = false,
}: {
  eyebrow?: string;
  title: ReactNode;
  sub?: string;
  center?: boolean;
}) {
  return (
    <ScrollReveal className={`mb-12 max-w-3xl ${center ? "mx-auto text-center" : ""}`}>
      {eyebrow && (
        <p className="mb-4 font-dm text-sm font-semibold uppercase tracking-[0.14em] text-accent">
          {eyebrow}
        </p>
      )}
      <h2 className="text-balance font-display text-3xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-4xl md:text-5xl">
        {title}
      </h2>
      {sub && <p className="mt-5 font-dm text-lg leading-relaxed text-muted">{sub}</p>}
    </ScrollReveal>
  );
}

export const CALENDLY_URL = "https://calendly.com/optelyofficial/15min";

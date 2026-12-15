import { ReactNode } from "react";
import ScrollReveal from "@/components/shared/ScrollReveal";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  delay?: number;
}

/** Light content card. Name kept so older pages keep working. */
export default function GlassCard({ children, className = "", hover = true, delay = 0 }: GlassCardProps) {
  return (
    <ScrollReveal
      delay={delay}
      className={`rounded-2xl border border-border bg-surface shadow-card transition-shadow duration-300 ${
        hover ? "hover:shadow-lift" : ""
      } ${className}`}
    >
      {children}
    </ScrollReveal>
  );
}

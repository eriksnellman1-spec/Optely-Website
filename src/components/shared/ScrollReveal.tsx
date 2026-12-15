import { ReactNode } from "react";

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  direction?: "up" | "left" | "right" | "none";
}

/**
 * Plain wrapper. Sections used to fade in on scroll; the new design keeps the page still
 * and saves motion for the one place it matters (the live analysis in the hero).
 * Kept as a component so existing pages don't need changes.
 */
export default function ScrollReveal({ children, className = "" }: ScrollRevealProps) {
  return <div className={className}>{children}</div>;
}

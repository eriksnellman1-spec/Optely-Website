"use client";

import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/** Talet räknar upp från 0 när det syns. */
export function CountUp({
  value,
  digits = 0,
  suffix = "",
  className,
}: {
  value: number;
  digits?: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    return () => controls.stop();
  }, [inView, value, reduce]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {(reduce ? value : shown).toLocaleString("sv-FI", { maximumFractionDigits: digits, minimumFractionDigits: digits })}
      {suffix}
    </span>
  );
}

/** Kort som tonar in och glider upp, i tur och ordning efter `index`. */
export function Reveal({ index = 0, className, children }: { index?: number; className?: string; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      className={className}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, delay: Math.min(index, 8) * 0.06, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.section>
  );
}

/** Stapel som växer fram till `value` procent av bredden. */
export function Bar({
  value,
  color,
  delay = 0,
  className,
  height = "h-2",
}: {
  value: number;
  color: string;
  delay?: number;
  className?: string;
  height?: string;
}) {
  const reduce = useReducedMotion();
  const w = `${Math.max(0, Math.min(100, value))}%`;
  return (
    <div className={cn("w-full overflow-hidden rounded-full bg-surface-2", height, className)}>
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
        initial={reduce ? false : { width: 0 }}
        whileInView={{ width: w }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

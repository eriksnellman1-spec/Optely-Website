"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { setDealValue } from "@/lib/actions/customers";
import { cn } from "@/lib/utils";

/** Redigerbart belopp på bolagets affär. Sparas när fältet lämnas. */
export function DealValueInput({
  companyId,
  value,
  label,
  className,
}: {
  companyId: string;
  value: number | null;
  label: string;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);
  const [current, setCurrent] = useState(value);
  const [, start] = useTransition();

  function save(raw: string) {
    const cleaned = raw.replace(/\s/g, "").replace(",", ".");
    const next = cleaned === "" ? null : Number(cleaned);
    if (next !== null && (!Number.isFinite(next) || next < 0)) {
      toast.error("Skriv ett belopp i euro, t.ex. 999.");
      return;
    }
    if (next === current) return;
    const before = current;
    setCurrent(next);
    start(async () => {
      const r = await setDealValue(companyId, next);
      if (!r.ok) {
        setCurrent(before);
        toast.error(r.error);
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    });
  }

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <Input
        inputMode="decimal"
        aria-label={label}
        defaultValue={value === null ? "" : String(value)}
        placeholder="0"
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-8 w-24 text-right font-mono tabular-nums"
      />
      <span className="text-sm text-muted-foreground">€</span>
      <Check className={cn("size-4 shrink-0 text-status-green transition-opacity", saved ? "opacity-100" : "opacity-0")} />
    </span>
  );
}

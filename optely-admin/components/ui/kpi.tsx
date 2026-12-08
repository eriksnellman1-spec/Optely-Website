import { cn } from "@/lib/utils";

/** Compact KPI tile: label, value, optional sub line coloured by tone. */
export function Kpi({
  label,
  value,
  sub,
  tone,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "good" | "bad" | "warn" | null;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-border bg-surface p-4", className)}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1.5 font-mono text-xl font-medium tracking-tight tabular-nums">{value}</div>
      {sub && (
        <div
          className={cn(
            "mt-1 text-xs text-subtle",
            tone === "good" && "text-status-green",
            tone === "bad" && "text-status-red",
            tone === "warn" && "text-status-yellow",
          )}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

export function toneOf(v: number | null | undefined, invert = false): "good" | "bad" | null {
  if (v === null || v === undefined || !Number.isFinite(v) || v === 0) return null;
  return (v > 0) !== invert ? "good" : "bad";
}

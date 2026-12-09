import Link from "next/link";

import { cn } from "@/lib/utils";

/** Filter chips that are plain links (server rendered). */
export function Chips({ items }: { items: { label: string; href: string; active: boolean; count?: number }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <Link
          key={i.label}
          href={i.href}
          scroll={false}
          className={cn(
            "rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground hover:bg-accent",
            i.active && "border-foreground/20 bg-accent text-foreground",
          )}
        >
          {i.label}
          {i.count !== undefined && <span className="ml-1 font-mono text-subtle tabular-nums">{i.count}</span>}
        </Link>
      ))}
    </div>
  );
}

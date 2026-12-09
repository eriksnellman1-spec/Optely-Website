import { cn } from "@/lib/utils";

export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full text-sm [&_td]:h-9 [&_td]:px-3 [&_th]:h-8 [&_th]:px-3", className)} {...props} />
    </div>
  );
}

export function Th({ className, num, ...props }: React.ComponentProps<"th"> & { num?: boolean }) {
  return (
    <th
      className={cn(
        "border-b border-border text-left text-xs font-medium whitespace-nowrap text-muted-foreground",
        num && "text-right",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, num, ...props }: React.ComponentProps<"td"> & { num?: boolean }) {
  return (
    <td
      className={cn("border-b border-border/70 whitespace-nowrap", num && "text-right font-mono tabular-nums", className)}
      {...props}
    />
  );
}

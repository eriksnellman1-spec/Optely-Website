"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusDot } from "@/components/ui/status-dot";
import { setCompanyStatus, type CompanyStatus } from "@/lib/actions/companies";
import { COMPANY_STATUS, COMPANY_STATUS_ORDER } from "@/lib/labels";
import { cn } from "@/lib/utils";

/** Status som går att klicka och ändra (t.ex. rätta en felklickning), med Ångra i toasten. */
export function StatusPicker({
  companyId,
  status,
  className,
}: {
  companyId: string;
  status: CompanyStatus | null;
  className?: string;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState<CompanyStatus | null>(status);
  const [shown, setShown] = useState(status);
  const [, startTransition] = useTransition();

  // Ny status från servern (t.ex. realtid) vinner över den lokala.
  if (status !== shown) {
    setShown(status);
    setCurrent(status);
  }

  function change(next: CompanyStatus, undo = false) {
    const before = current;
    setCurrent(next);
    startTransition(async () => {
      const r = await setCompanyStatus(companyId, next);
      if (!r.ok) {
        setCurrent(before);
        toast.error(r.error);
        return;
      }
      router.refresh();
      if (undo) {
        toast.success(`Status återställd till ${COMPANY_STATUS[next].label}`);
        return;
      }
      const previous = r.data.previous;
      toast.success(`Status ändrad till ${COMPANY_STATUS[next].label}`, {
        action: previous !== next ? { label: "Ångra", onClick: () => change(previous, true) } : undefined,
      });
    });
  }

  const meta = current ? COMPANY_STATUS[current] : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "-mx-1.5 inline-flex max-w-full items-center gap-2 rounded-md px-1.5 py-0.5 text-xs transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        aria-label="Ändra status"
        title="Ändra status"
      >
        {meta ? (
          <>
            <StatusDot tone={meta.tone} />
            <span className={cn("truncate", meta.tone === "brand" && "text-brand")}>{meta.label}</span>
          </>
        ) : (
          <span className="text-subtle">Ingen status</span>
        )}
        <ChevronDown className="size-3 shrink-0 text-subtle" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        {COMPANY_STATUS_ORDER.map((s) => (
          <DropdownMenuItem key={s} onSelect={() => s !== current && change(s)} className="gap-2 text-xs">
            <StatusDot tone={COMPANY_STATUS[s].tone} />
            <span className="flex-1">{COMPANY_STATUS[s].label}</span>
            {s === current && <Check className="size-3.5 text-muted-foreground" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

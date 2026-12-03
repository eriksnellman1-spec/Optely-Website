"use client";

import { useState, useTransition } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveNewPerDay } from "@/lib/actions/settings";

export function NewPerDayForm({ initial }: { initial: number }) {
  const [value, setValue] = useState(String(initial));
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveNewPerDay(Number(value));
          if (!r.ok) toast.error(r.error);
          else toast.success("Sparat");
        });
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <Input
        type="number"
        min={0}
        max={200}
        aria-label="Nya bolag per ringdag"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-24 text-right font-mono tabular-nums"
      />
      <span className="text-sm text-muted-foreground">nya bolag släpps in i ringkön per ringdag</span>
      <Button type="submit" size="sm" disabled={pending || Number(value) === initial}>
        <Save /> Spara
      </Button>
    </form>
  );
}

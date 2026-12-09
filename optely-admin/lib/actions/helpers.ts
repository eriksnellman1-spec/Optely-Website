import "server-only";

import { redirect } from "next/navigation";

import { parseNumber } from "@/lib/format";

/** A validation error whose message is shown to Erik as is. */
export class UserError extends Error {}

/** Redirect back with a toast message. `path` may contain a query; `hash` is appended last. */
export function back(path: string, msg: { ok?: string; fel?: string }, hash = ""): never {
  const [p, q = ""] = path.split("?");
  const params = new URLSearchParams(q);
  if (msg.ok) params.set("ok", msg.ok);
  if (msg.fel) params.set("fel", msg.fel);
  const qs = params.toString();
  redirect(`${p}${qs ? `?${qs}` : ""}${hash}`);
}

export function str(fd: FormData, key: string, max = 500): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}

/** Optional number: empty → null, invalid → UserError. */
export function num(fd: FormData, key: string, label: string): number | null {
  const v = parseNumber(fd.get(key));
  if (Number.isNaN(v)) throw new UserError(`${label} är inte ett giltigt tal.`);
  return v;
}

/** Runs a mutation; maps UserError / database errors to a message. */
export async function attempt(fn: () => Promise<string>): Promise<{ ok?: string; fel?: string }> {
  try {
    return { ok: await fn() };
  } catch (e) {
    if (e instanceof UserError) return { fel: e.message };
    console.error(e);
    const m = e instanceof Error ? e.message : String(e);
    if (/duplicate key/.test(m)) return { fel: "Det finns redan en post med samma värde." };
    return { fel: "Det gick inte att spara. Försök igen." };
  }
}

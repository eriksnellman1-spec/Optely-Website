"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

/** Shows ?ok= / ?fel= from a server action redirect as a toast, then cleans the URL. */
function FlashInner() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const ok = params.get("ok");
  const err = params.get("fel");

  useEffect(() => {
    if (!ok && !err) return;
    if (ok) toast.success(ok);
    if (err) toast.error(err);
    const next = new URLSearchParams(params.toString());
    next.delete("ok");
    next.delete("fel");
    const q = next.toString();
    router.replace(`${pathname}${q ? `?${q}` : ""}${window.location.hash}`, { scroll: false });
  }, [ok, err, params, pathname, router]);

  return null;
}

export function Flash() {
  return (
    <Suspense fallback={null}>
      <FlashInner />
    </Suspense>
  );
}

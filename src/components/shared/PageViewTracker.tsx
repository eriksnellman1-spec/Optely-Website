"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/track";

/** Logs a page view per route, plus how far down the home page visitors scroll. */
export default function PageViewTracker() {
  const pathname = usePathname();
  const depths = useRef(new Set<number>());

  useEffect(() => {
    track("page_view");
    depths.current = new Set();
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      const pct = (window.scrollY / max) * 100;
      for (const d of [25, 50, 75, 100]) {
        if (pct >= d - 1 && !depths.current.has(d)) {
          depths.current.add(d);
          track("scroll_depth", { depth: d });
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  return null;
}

"use client";

import { track as vercelTrack } from "@vercel/analytics";

type Props = Record<string, string | number | boolean>;

// Random per page load; nothing is stored on the visitor's device
const visitor =
  typeof window !== "undefined" ? Math.random().toString(36).slice(2, 12) + Date.now().toString(36) : "";

/**
 * Click and conversion events. Logged to our own Supabase table (via /api/track)
 * and to Vercel Web Analytics custom events where the plan supports them.
 */
export function track(event: string, props: Props = {}) {
  try {
    const { location, ...rest } = props;
    const payload = JSON.stringify({
      event,
      path: window.location.pathname + window.location.hash,
      location: typeof location === "string" ? location : undefined,
      locale: document.documentElement.lang,
      visitor,
      referrer: event === "page_view" ? document.referrer : undefined,
      device: window.innerWidth < 768 ? "mobile" : "desktop",
      props: rest,
    });
    const sent = navigator.sendBeacon?.("/api/track", new Blob([payload], { type: "application/json" }));
    if (!sent) fetch("/api/track", { method: "POST", body: payload, keepalive: true }).catch(() => {});
    if (event !== "page_view") vercelTrack(event, { path: window.location.pathname, ...props });
  } catch {
    // Analytics must never break the page
  }
}

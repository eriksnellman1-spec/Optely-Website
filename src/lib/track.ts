"use client";

import { track as vercelTrack } from "@vercel/analytics";

/**
 * Click and conversion events. Sent to Vercel Web Analytics (custom events),
 * so every CTA, form and calculator step can be compared in the dashboard.
 */
export function track(event: string, props: Record<string, string | number | boolean> = {}) {
  try {
    vercelTrack(event, { path: window.location.pathname, ...props });
  } catch {
    // Analytics must never break the page
  }
}

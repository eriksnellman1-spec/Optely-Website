"use client";

import { ReactNode } from "react";
import { track } from "@/lib/track";

/** Anchor that reports a click event before navigating. */
export default function TrackedLink({
  href,
  event,
  location,
  className,
  children,
  external = false,
}: {
  href: string;
  event: string;
  location: string;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={() => track(event, { location })}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}

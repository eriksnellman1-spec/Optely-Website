import localFont from "next/font/local";

// Self-hosted (latin subset) so builds don't depend on Google Fonts.

// Headings: Inter Tight (variable weight)
export const display = localFont({
  src: [{ path: "./fonts/inter-tight-latin-var.woff2", weight: "400 800", style: "normal" }],
  variable: "--font-display",
  display: "swap",
  preload: true,
});

// Accent words in headings: Instrument Serif italic
export const serif = localFont({
  src: [{ path: "./fonts/instrument-serif-latin-italic.woff2", weight: "400", style: "italic" }],
  variable: "--font-serif",
  display: "swap",
});

export const dmSans = localFont({
  src: [
    { path: "./fonts/dm-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/dm-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/dm-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-dm-sans",
  display: "swap",
  preload: true,
});

export const jetbrainsMono = localFont({
  src: [
    { path: "./fonts/jetbrains-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/jetbrains-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-jetbrains",
  display: "swap",
});

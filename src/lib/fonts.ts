import localFont from "next/font/local";

// Self-hosted (latin subset) so builds don't depend on Google Fonts.
// One family for everything: Familjen Grotesk, a Swedish grotesk with a bit of character.
export const display = localFont({
  src: [
    { path: "./fonts/familjen-grotesk-latin-var.woff2", weight: "400 700", style: "normal" },
    { path: "./fonts/familjen-grotesk-latin-var-italic.woff2", weight: "400 700", style: "italic" },
  ],
  variable: "--font-display",
  display: "swap",
  preload: true,
});

// Older names, kept so existing imports keep working. All point to the same family.
export const serif = display;
export const dmSans = display;
export const jetbrainsMono = display;

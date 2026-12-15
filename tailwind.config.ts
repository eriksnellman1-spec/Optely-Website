import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Light, calm base with one strong accent
        bg: "#FAFAF7",
        surface: "#FFFFFF",
        "surface-2": "#F2F1EC",
        border: "#E5E3DC",
        ink: "#111110",
        accent: "#2443E6",
        "accent-light": "#2443E6",
        "accent-soft": "#E9EDFF",
        muted: "#5E5C57",
        success: "#15803D",
        // Used by the AI analysis page: highlight and "by hand today" marker
        lichen: "#E9EDFF",
        barn: "#B42318",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        dm: ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "monospace"],
      },
      animation: {
        marquee: "marquee 40s linear infinite",
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(17,17,16,0.04), 0 8px 24px -12px rgba(17,17,16,0.12)",
        lift: "0 2px 4px rgba(17,17,16,0.04), 0 24px 48px -20px rgba(17,17,16,0.22)",
        "glow-blue": "0 8px 24px -8px rgba(36,67,230,0.55)",
        "glow-blue-sm": "0 4px 12px -4px rgba(36,67,230,0.4)",
        "glow-blue-lg": "0 12px 32px -8px rgba(36,67,230,0.6)",
      },
    },
  },
  plugins: [],
};
export default config;

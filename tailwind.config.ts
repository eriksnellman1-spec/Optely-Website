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
        // Ostrobothnian coast: snow, granite, deep fjärd water, lichen and barn red
        bg: "#F1F3F2",
        surface: "#FAFBFA",
        "surface-2": "#E3E8E6",
        border: "#CBD3D1",
        ink: "#1C2326",
        accent: "#134E5E",
        "accent-light": "#1E6A7E",
        "accent-soft": "#DCE8E8",
        muted: "#56636A",
        success: "#2F6B3A",
        lichen: "#DCE57C",
        barn: "#A3392A",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        serif: ["var(--font-display)", "system-ui", "sans-serif"],
        dm: ["var(--font-display)", "system-ui", "sans-serif"],
        mono: ["var(--font-display)", "system-ui", "sans-serif"],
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
        card: "none",
        lift: "0 1px 0 rgba(28,35,38,0.06)",
        "glow-blue": "none",
        "glow-blue-sm": "none",
        "glow-blue-lg": "none",
      },
    },
  },
  plugins: [],
};
export default config;

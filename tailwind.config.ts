import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111315",
        canvas: "#FAF9F6",
        panel: "#FFFFFF",
        elevated: "#F3F2EE",
        line: "#E8E6E0",
        lime: "#D95D39",
        amber: "#D95D39",
        pulse: "#C94A32",
        sky: "#15803D",
        violet: "#7565A8",
        brand: "#D95D39",
        forest: "#15803D",
        ash: "#868C98",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glow: "0 0 24px rgba(217,93,57,.10)",
        "surface-inset": "inset 0 1px 0 rgba(17,19,21,.025)",
        "card-float": "0 8px 24px rgba(17,19,21,.035)",
      },
      backgroundImage: {
        "streak-fire": "linear-gradient(135deg, #D95D39 0%, #A84123 100%)",
        "brand-glow": "radial-gradient(ellipse at top, rgba(217,93,57,.08), transparent 65%)",
      },
      borderRadius: { card: "1.25rem", "card-lg": "1.75rem" },
    },
  },
  plugins: [],
};

export default config;

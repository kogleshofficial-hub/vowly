import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111315",
        canvas: "#FAF9F6",
        panel: "#FFFFFF",
        elevated: "#F2F0EB",
        sand: "#EAE7E0",
        line: "#E8E6E0",
        lime: "#D95D39",
        amber: "#B45309",
        pulse: "#C94A32",
        sky: "#15803D",
        violet: "#7565A8",
        brand: "#D95D39",
        forest: "#15803D",
        ash: "#7E8591",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glow: "0 0 24px rgba(217,93,57,.10)",
        "surface-inset": "inset 0 1px 0 rgba(17,19,21,.025)",
        "card-float": "0 1px 2px rgba(17,19,21,.04), 0 8px 24px -12px rgba(17,19,21,.08)",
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

import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111113",
        canvas: "#FAFAFA",
        panel: "#FFFFFF",
        elevated: "#FFFFFF",
        well: "#111113",
        sand: "#F4F4F5",
        line: "rgba(17,17,19,0.08)",
        lime: "#10B981",
        amber: "#D97706",
        pulse: "#10B981",
        sky: "#0EA5E9",
        violet: "#7C3AED",
        brand: "#10B981",
        forest: "#047857",
        ash: "#71717A",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glow: "0 0 30px rgba(16,185,129,0.11)",
        "surface-inset": "inset 0 1px 0 rgba(17,17,19,0.04)",
        "card-float": "0 8px 30px rgb(0 0 0 / 0.04)",
        "hero-float": "0 20px 50px rgba(0,0,0,0.08)",
        "well-inset": "inset 0 2px 8px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.08)",
      },
      backgroundImage: {
        "streak-fire": "linear-gradient(135deg, #D97706 0%, #10B981 100%)",
        "brand-glow": "radial-gradient(ellipse at top, rgba(245,158,11,0.10), transparent 68%)",
      },
      borderRadius: { card: "1.25rem", "card-lg": "1.75rem" },
    },
  },
  plugins: [],
};

export default config;

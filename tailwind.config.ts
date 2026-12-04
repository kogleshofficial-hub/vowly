import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#F4F4F5",
        canvas: "#050507",
        panel: "#141418",
        elevated: "#19191F",
        well: "#0C0C0F",
        sand: "#222229",
        line: "rgba(255,255,255,0.08)",
        lime: "#BEF264",
        amber: "#F59E0B",
        pulse: "#BEF264",
        sky: "#10B981",
        violet: "#A78BFA",
        brand: "#BEF264",
        forest: "#10B981",
        ash: "#A1A1AA",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glow: "0 0 30px rgba(190,242,100,0.11)",
        "surface-inset": "inset 0 1px 0 rgba(255,255,255,0.1)",
        "card-float": "0 18px 50px -34px rgba(0,0,0,0.9), inset 0 1px 0 rgba(255,255,255,0.08)",
        "well-inset": "inset 0 2px 8px rgba(0,0,0,0.46), inset 0 1px 0 rgba(255,255,255,0.025)",
      },
      backgroundImage: {
        "streak-fire": "linear-gradient(135deg, #F59E0B 0%, #BEF264 100%)",
        "brand-glow": "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(190,242,100,0.08), transparent)",
      },
      borderRadius: { card: "1.25rem", "card-lg": "1.75rem" },
    },
  },
  plugins: [],
};

export default config;

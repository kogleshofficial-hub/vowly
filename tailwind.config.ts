import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#09090B", canvas: "#09090B", panel: "#111114", elevated: "#18181C",
        line: "#27272A", lime: "#A3E635", amber: "#F59E0B", pulse: "#EF4444",
        sky: "#38BDF8", violet: "#A855F7",
      },
      fontFamily: {
        sans: ["Inter", "Plus Jakarta Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glow: "0 0 32px rgba(163,230,53,.18)",
        "surface-inset": "inset 0 1px 0 0 rgba(255,255,255,.06)",
        "card-float": "0 24px 80px rgba(0,0,0,.36), inset 0 1px 0 rgba(255,255,255,.05)",
      },
      backgroundImage: {
        "streak-fire": "linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)",
        "brand-glow": "radial-gradient(ellipse at top, rgba(163,230,53,.14), transparent 65%)",
      },
      borderRadius: { card: "1.25rem", "card-lg": "1.75rem" },
    },
  },
  plugins: [],
};

export default config;

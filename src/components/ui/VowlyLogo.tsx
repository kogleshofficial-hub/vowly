import type { CSSProperties } from "react";

interface VowlyLogoProps {
  size?: "sm" | "md" | "lg";
  wordmark?: boolean;
  className?: string;
}

const sizes = {
  sm: { icon: 30, word: "text-lg" },
  md: { icon: 38, word: "text-xl" },
  lg: { icon: 48, word: "text-2xl" },
} satisfies Record<VowlyLogoProps["size"] & string, { icon: number; word: string }>;

export function VowlyLogo({
  size = "md",
  wordmark = true,
  className = "",
}: VowlyLogoProps) {
  const selected = sizes[size];
  const style = { "--vowly-lime": "#A3E635" } as CSSProperties;

  return (
    <span
      className={"inline-flex shrink-0 items-center gap-2.5 " + className}
      style={style}
      aria-label="VOWLY"
    >
      <svg
        width={selected.icon}
        height={selected.icon}
        viewBox="0 0 48 48"
        className="rounded-xl border border-lime/15 bg-lime/[0.045] p-1"
        fill="none"
        role="img"
        aria-hidden="true"
      >
        <path
          d="M24 3.5 41 10v12.2c0 10.4-6.8 17.5-17 22.3C13.8 39.7 7 32.6 7 22.2V10L24 3.5Z"
          stroke="var(--vowly-lime)"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="m13.5 24.2 7.1 7.1L35 16.8"
          stroke="var(--vowly-lime)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 3.5v11.2"
          stroke="var(--vowly-lime)"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity=".42"
        />
      </svg>
      {wordmark && (
        <span className={selected.word + " font-black tracking-[.18em] text-zinc-50"}>
          VOWLY<span className="text-lime">.</span>
        </span>
      )}
    </span>
  );
}

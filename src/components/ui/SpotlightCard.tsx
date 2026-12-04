"use client";

import { useRef, type HTMLAttributes, type MouseEvent } from "react";

type SpotlightCardProps = HTMLAttributes<HTMLDivElement>;

export function SpotlightCard({ className = "", children, onMouseMove, onMouseLeave, ...props }: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  function trackPointer(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    cardRef.current?.style.setProperty("--mouse-x", `${event.clientX - rect.left}px`);
    cardRef.current?.style.setProperty("--mouse-y", `${event.clientY - rect.top}px`);
    onMouseMove?.(event);
  }

  function resetPointer(event: MouseEvent<HTMLDivElement>) {
    cardRef.current?.style.setProperty("--mouse-x", "50%");
    cardRef.current?.style.setProperty("--mouse-y", "50%");
    onMouseLeave?.(event);
  }

  return (
    <div
      ref={cardRef}
      className={"spotlight-card rounded-[26px] " + className}
      onMouseMove={trackPointer}
      onMouseLeave={resetPointer}
      {...props}
    >
      {children}
    </div>
  );
}

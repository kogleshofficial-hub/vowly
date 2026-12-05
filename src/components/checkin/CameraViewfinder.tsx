"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { LoaderCircle } from "lucide-react";

type CameraViewfinderProps = {
  videoRef: RefObject<HTMLVideoElement | null>;
  onCapture: () => void;
  disabled?: boolean;
  busy?: boolean;
  error?: string;
  className?: string;
  children?: ReactNode;
};

function formatLocalClock() {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());
}

export function CameraViewfinder({
  videoRef,
  onCapture,
  disabled = false,
  busy = false,
  error = "",
  className = "",
  children,
}: CameraViewfinderProps) {
  const [clock, setClock] = useState("06:15:00 AM");

  useEffect(() => {
    const updateClock = () => setClock(formatLocalClock());
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className={"viewfinder-frame hardware-module relative overflow-hidden " + className}>
      <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />
      <div className="viewfinder-grid absolute inset-0 z-[1]" aria-hidden="true" />
      <div className="viewfinder-brackets" aria-hidden="true" />
      {children}
      <div className="pointer-events-none absolute left-4 right-4 top-4 z-20 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/45 px-3 py-2 text-[8px] font-bold tracking-[0.14em] text-white backdrop-blur-md">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          REC · PROOF READY
        </span>
        <span className="rounded-full border border-white/20 bg-black/45 px-3 py-1.5 font-mono text-[10px] font-semibold text-white backdrop-blur-md">1x</span>
      </div>
      <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 font-mono text-[9px] font-semibold tabular-nums tracking-[0.08em] text-white/85 backdrop-blur-md">{clock}</div>
      <button type="button" aria-label="Capture live proof" disabled={disabled || busy} onClick={onCapture} className="absolute bottom-3 left-1/2 z-30 flex h-[68px] w-[68px] -translate-x-1/2 items-center justify-center rounded-full border-[4px] border-white/80 bg-black/35 p-1.5 shadow-[0_0_0_7px_rgba(255,255,255,.08)] transition-transform active:scale-90 disabled:cursor-not-allowed disabled:opacity-50">
        <span className="h-full w-full rounded-full border border-white/40 bg-[#BEF264] shadow-[inset_0_2px_4px_rgba(255,255,255,.5),0_4px_12px_rgba(0,0,0,.25)]" />
      </button>
      {busy && <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#09090B]/65 text-white backdrop-blur-sm"><LoaderCircle size={26} className="animate-spin" /><span className="mt-3 text-[10px] font-semibold">Verifying your live frame</span></div>}
      {!busy && error && <div role="alert" className="absolute inset-x-3 bottom-20 z-40 rounded-xl border border-white/15 bg-[#09090B]/85 px-3 py-2 text-[10px] leading-5 text-white shadow-lg">{error}</div>}
    </div>
  );
}

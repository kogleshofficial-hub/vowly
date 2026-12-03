"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Loader2, Share2, X } from "lucide-react";

type Props = {
  proofId: string;
  streak: number;
  habitTitle: string;
  squadName: string;
  capturedAt?: string | null;
  squadStatus?: string;
  captureQualityPassed?: boolean;
  autoOpen?: boolean;
};

function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement) {
  const scale = Math.max(1080 / image.naturalWidth, 1920 / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.drawImage(image, (1080 - width) / 2, (1920 - height) / 2, width, height);
}

function drawStory(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  props: Props,
  time: string,
) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas export is unavailable in this browser.");
  canvas.width = 1080;
  canvas.height = 1920;
  drawCover(context, image);

  const scrim = context.createLinearGradient(0, 660, 0, 1920);
  scrim.addColorStop(0, "rgba(17,19,21,0)");
  scrim.addColorStop(0.45, "rgba(17,19,21,0.30)");
  scrim.addColorStop(1, "rgba(17,19,21,0.92)");
  context.fillStyle = scrim;
  context.fillRect(0, 0, 1080, 1920);

  context.fillStyle = "rgba(17,19,21,0.24)";
  context.fillRect(0, 0, 1080, 230);
  context.fillStyle = "#FAF9F6";
  context.font = "800 44px Arial, Helvetica, sans-serif";
  context.fillText("VOWLY", 76, 112);
  context.fillStyle = "#D95D39";
  context.fillRect(240, 75, 8, 42);
  context.fillStyle = "rgba(250,249,246,0.78)";
  context.font = "700 22px Arial, Helvetica, sans-serif";
  context.fillText("PROVE YOUR WORD", 76, 170);

  context.save();
  context.shadowColor = "rgba(0,0,0,0.30)";
  context.shadowBlur = 36;
  context.fillStyle = "rgba(250,249,246,0.19)";
  context.beginPath();
  context.roundRect(52, 1150, 976, 590, 42);
  context.fill();
  context.restore();
  context.strokeStyle = "rgba(250,249,246,0.40)";
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(52, 1150, 976, 590, 42);
  context.stroke();

  context.fillStyle = "#FAF9F6";
  context.font = "900 98px Arial, Helvetica, sans-serif";
  context.fillText("DAY " + String(Math.max(1, props.streak)).padStart(2, "0"), 94, 1290);
  context.fillStyle = "#F3B7A4";
  context.font = "800 27px Arial, Helvetica, sans-serif";
  context.fillText("🔥  STREAK", 100, 1345);

  context.fillStyle = "#FAF9F6";
  context.font = "800 43px Arial, Helvetica, sans-serif";
  context.fillText((props.habitTitle || "My daily habit").trim().slice(0, 44), 94, 1450, 860);
  context.fillStyle = "rgba(250,249,246,0.86)";
  context.font = "700 27px Arial, Helvetica, sans-serif";
  context.fillText((props.captureQualityPassed ? "VERIFIED LIVE · " : "CHECK-IN PHOTO · ") + time, 94, 1515, 860);
  context.fillText((props.squadStatus || "Squad check-in recorded").slice(0, 48), 94, 1575, 860);
  context.fillStyle = "rgba(250,249,246,0.66)";
  context.font = "600 25px Arial, Helvetica, sans-serif";
  context.fillText((props.squadName || "VOWLY Squad").slice(0, 42), 94, 1650, 860);

  context.fillStyle = "rgba(17,19,21,0.80)";
  context.fillRect(0, 1800, 1080, 120);
  context.fillStyle = "#FAF9F6";
  context.font = "700 24px Arial, Helvetica, sans-serif";
  context.fillText("VOWLY · Prove Your Word · vowly-ochre.vercel.app", 74, 1870);
}

function liveTime(value?: string | null): string {
  if (!value) return "TIME UNAVAILABLE";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "TIME UNAVAILABLE";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function StoryFlexModal(props: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { autoOpen, proofId, streak, habitTitle, squadName, capturedAt, squadStatus } = props;

  useEffect(() => {
    if (!autoOpen) return;
    const frame = window.requestAnimationFrame(() => setOpen(true));
    return () => window.cancelAnimationFrame(frame);
  }, [autoOpen]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let objectUrl = "";

    async function render() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/proof-image/" + encodeURIComponent(proofId), {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) {
          const details = await response.json().catch(() => null) as { error?: string } | null;
          throw new Error(details?.error || "Your proof photo could not be loaded. Please refresh and try again.");
        }

        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("The proof photo could not be decoded."));
          image.src = objectUrl;
        });
        if (!cancelled && canvasRef.current) {
          drawStory(canvasRef.current, image, { proofId, streak, habitTitle, squadName, capturedAt, squadStatus, captureQualityPassed: props.captureQualityPassed }, liveTime(capturedAt));
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not create the Story card.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    const frame = window.requestAnimationFrame(() => {
      void render();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, proofId, streak, habitTitle, squadName, capturedAt, squadStatus, props.captureQualityPassed]);

  function download() {
    const canvas = canvasRef.current;
    if (!canvas || loading || error) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setError("The Story PNG could not be exported.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "vowly-day-" + String(streak) + "-story.png";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  async function copyCaption() {
    setError("");
    const text = "I kept my word today. Day " + streak + ". " +
      (habitTitle || "My daily habit") +
      ". One promise at a time. Prove yours on VOWLY: https://vowly-ochre.vercel.app";
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Clipboard access is unavailable in this browser.");
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#D95D39]/25 bg-[#D95D39]/[0.07] px-3 py-2.5 text-[11px] font-bold text-[#B94B2D] transition active:translate-y-px">
        <Share2 size={15} /> Create Story Card
      </button>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#111315]/80 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Create your VOWLY Story card">
          <div className="my-auto w-full max-w-md rounded-3xl border border-[#111315]/10 bg-[#FAF9F6] p-4 text-[#111315] shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black tracking-[.16em] text-[#D95D39]">VOWLY · STORY FLEX</p>
                <p className="mt-1 text-[10px] text-[#525866]">Your check-in photo, streak and squad update.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close Story card" className="rounded-full border border-[#111315]/10 p-2 text-[#525866]"><X size={16} /></button>
            </div>
            <div className="mx-auto w-full max-w-[245px] overflow-hidden rounded-2xl border border-[#111315]/10 bg-[#F3F2EE]" style={{ aspectRatio: "9 / 16" }}>
              <canvas ref={canvasRef} width={1080} height={1920} className="h-full w-full object-contain" />
            </div>
            {loading && <p className="mt-3 flex items-center justify-center gap-2 text-xs text-[#525866]"><Loader2 size={14} className="animate-spin" /> Preparing the Story card...</p>}
            {error && <p role="alert" className="mt-3 rounded-xl border border-red-500/20 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" disabled={loading || Boolean(error)} onClick={download} className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl py-3 text-xs font-black disabled:opacity-40"><Download size={15} /> Download 9:16 Story PNG</button>
              <button type="button" disabled={loading} onClick={() => void copyCaption()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#111315]/10 bg-white py-3 text-xs font-bold disabled:opacity-40">{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Caption Copied" : "Copy Reel / Story Caption"}</button>
            </div>
            <p className="mt-3 text-center text-[10px] leading-5 text-[#868C98]">Your original photo remains private in VOWLY. The PNG is shared only when you choose to post it.</p>
          </div>
        </div>
      )}
    </>
  );
}

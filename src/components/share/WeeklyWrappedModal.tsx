"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, Copy, Download, Share2, X } from "lucide-react";

type Member = { userId: string; name: string };
type Proof = { userId: string; proofDate: string; respectCount: number; fireCount: number; lightningCount: number };
type Props = { squadName: string; missionTag: string; members: Member[]; proofs: Proof[] };

const PAPER = "#FAF9F6";
const INK = "#111315";
const OCHRE = "#D95D39";
const GREEN = "#15803D";
const subscribeToNothing = () => () => {};
const getMountedSnapshot = () => true;
const getServerMountedSnapshot = () => false;

function drawWrappedCard(canvas: HTMLCanvasElement, props: Props, ratio: "4:5" | "9:16", stats: {
  kept: number; total: number; percent: number; mvp: string; matrix: boolean[][]; days: string[];
}) {
  const width = 1080;
  const height = ratio === "4:5" ? 1350 : 1920;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable.");
  context.fillStyle = PAPER;
  context.fillRect(0, 0, width, height);
  context.fillStyle = INK;
  context.fillRect(0, 0, width, 330);
  context.fillStyle = OCHRE;
  context.fillRect(0, 326, width, 4);

  context.fillStyle = PAPER;
  context.font = "800 36px Arial";
  context.fillText("VOWLY · SQUAD WEEKLY WRAPPED", 64, 88);
  context.fillStyle = "#E7B4A5";
  context.font = "600 25px Arial";
  context.fillText((props.squadName + " · " + props.missionTag).slice(0, 48), 64, 150);

  context.fillStyle = OCHRE;
  context.font = "800 24px Arial";
  context.fillText("FOLLOW-THROUGH SCORE", 64, 410);
  context.fillStyle = INK;
  context.font = "900 88px monospace";
  context.fillText(stats.kept + " / " + stats.total, 64, 520);
  context.fillStyle = GREEN;
  context.font = "900 62px monospace";
  context.fillText(stats.percent + "%", 64, 610);
  context.fillStyle = "#777D86";
  context.font = "600 24px Arial";
  context.fillText("Vows kept across the last seven days", 64, 660);

  context.fillStyle = INK;
  context.font = "800 25px Arial";
  context.fillText("WEEKLY MVP", 64, 755);
  context.font = "700 32px Arial";
  context.fillText(stats.mvp.slice(0, 32), 64, 800);

  context.font = "800 23px Arial";
  context.fillText("7-DAY SQUAD CHECK-IN MATRIX", 64, 875);
  const gridTop = 915;
  const cellWidth = 76;
  stats.days.forEach((day, index) => {
    context.fillStyle = "#777D86";
    context.font = "600 18px Arial";
    context.fillText(day, 300 + index * cellWidth, gridTop);
  });
  props.members.slice(0, 4).forEach((member, row) => {
    const y = gridTop + 46 + row * 50;
    context.fillStyle = INK;
    context.font = "600 18px Arial";
    context.fillText(member.name.slice(0, 19), 64, y + 6);
    stats.matrix[row]?.forEach((checked, col) => {
      context.beginPath();
      context.arc(315 + col * cellWidth, y, 10, 0, Math.PI * 2);
      context.fillStyle = checked ? GREEN : "#E5D9D2";
      context.fill();
    });
  });

  context.fillStyle = OCHRE;
  context.fillRect(64, height - 112, width - 128, 2);
  context.fillStyle = INK;
  context.font = "700 21px Arial";
  context.fillText("VOWLY · Prove Your Word · vowly-ochre.vercel.app", 64, height - 66);
}

export function WeeklyWrappedModal(props: Props) {
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(subscribeToNothing, getMountedSnapshot, getServerMountedSnapshot);
  const [ratio, setRatio] = useState<"4:5" | "9:16">("4:5");
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
 
  const stats = useMemo(() => {
    if (!mounted) {
      return {
        kept: 0,
        total: props.members.length * 7,
        percent: 0,
        mvp: "Your squad",
        matrix: props.members.slice(0, 4).map(() => Array.from({ length: 7 }, () => false)),
        days: ["", "", "", "", "", "", ""],
      };
    }
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const dates = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setUTCDate(day.getUTCDate() - (6 - index));
      return day.toISOString().slice(0, 10);
    });
    const total = props.members.length * 7;
    const weekly = props.proofs.filter((proof) => dates.includes(proof.proofDate));
    const kept = weekly.length;
    const scores = props.members.map((member) => {
      const rows = weekly.filter((proof) => proof.userId === member.userId);
      return {
        name: member.name,
        score: rows.length + rows.reduce((sum, proof) => sum + proof.respectCount + proof.fireCount + proof.lightningCount, 0),
      };
    }).sort((a, b) => b.score - a.score);
    const matrix = props.members.slice(0, 4).map((member) =>
      dates.map((date) => weekly.some((proof) => proof.userId === member.userId && proof.proofDate === date)),
    );
    const labels = dates.map((date) => new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z")).slice(0, 1));
    return {
      kept, total,
      percent: total > 0 ? Math.round((kept / total) * 100) : 0,
      mvp: scores[0]?.name || "Your squad",
      matrix,
      days: labels,
    };
  }, [mounted, props.members, props.proofs]);

  function renderCard() {
    if (mounted && canvasRef.current) drawWrappedCard(canvasRef.current, props, ratio, stats);
  }

  useEffect(() => {
    if (open && mounted && canvasRef.current) drawWrappedCard(canvasRef.current, props, ratio, stats);
  }, [open, mounted, ratio, stats, props]);

  function download() {
    renderCard();
    const canvas = canvasRef.current;
    if (!mounted || !canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "vowly-squad-weekly-wrapped.png";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  async function copyText() {
    const message = "Our squad kept " + stats.kept + " of " + stats.total + " vows this week (" + stats.percent + "%). " +
      props.squadName + " · " + props.missionTag + ". Weekly MVP: " + stats.mvp +
      ". Keep your word with us on VOWLY: https://vowly-ochre.vercel.app";
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#D95D39]/25 bg-[#D95D39]/10 px-3 text-xs font-bold text-[#F08A6B]">
        <Share2 size={14} /> Weekly Wrapped
      </button>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/80 p-3" role="dialog" aria-modal="true" aria-label="Squad Weekly Wrapped">
          <div className="my-auto w-full max-w-md rounded-2xl border border-zinc-700 bg-[#111315] p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-black tracking-wider text-[#F08A6B]">SQUAD WEEKLY WRAPPED</p>
                <p className="mt-1 text-[10px] text-zinc-400">A real summary of your squad&apos;s last seven days.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg border border-zinc-700 p-2 text-zinc-300"><X size={16} /></button>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setRatio("4:5")} className={"rounded-lg px-3 py-2 text-[10px] font-bold " + (ratio === "4:5" ? "bg-[#D95D39] text-white" : "border border-zinc-700 text-zinc-300")}>4:5</button>
              <button type="button" onClick={() => setRatio("9:16")} className={"rounded-lg px-3 py-2 text-[10px] font-bold " + (ratio === "9:16" ? "bg-[#D95D39] text-white" : "border border-zinc-700 text-zinc-300")}>9:16</button>
            </div>
            <div className="mt-3 overflow-hidden rounded-xl border border-zinc-700 bg-[#FAF9F6]" style={{ aspectRatio: ratio === "4:5" ? "4 / 5" : "9 / 16" }}>
              <canvas ref={canvasRef} className="h-full w-full" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={download} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#D95D39] text-xs font-bold text-white"><Download size={14} /> Download PNG Card</button>
              <button type="button" onClick={copyText} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-zinc-700 text-xs font-bold text-zinc-200">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy Share Text"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

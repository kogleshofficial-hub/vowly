"use client";

import { useState } from "react";
import { Check, Copy, Download, Flame, MessageCircle } from "lucide-react";

type Props = {
  currentStreak: number;
  squadCode?: string;
  squadName: string;
  graceShieldUnlocked?: boolean;
};

function exportMilestone(streak: number, squadName: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = "#FAF9F6";
  context.fillRect(0, 0, 1080, 1920);
  context.fillStyle = "#111315";
  context.fillRect(0, 0, 1080, 610);
  context.fillStyle = "#D95D39";
  context.fillRect(0, 600, 1080, 10);
  context.fillStyle = "#FAF9F6";
  context.font = "800 46px Arial";
  context.fillText("VOWLY · PROVE YOUR WORD", 76, 128);
  context.fillStyle = "#B94B2D";
  context.font = "800 30px Arial";
  context.fillText("MILESTONE UNLOCKED", 76, 790);
  context.fillStyle = "#111315";
  context.font = "900 170px Arial";
  context.fillText("DAY " + streak, 76, 1010);
  context.fillStyle = "#525866";
  context.font = "700 40px Arial";
  context.fillText("A promise, kept one day at a time.", 76, 1110);
  context.font = "600 30px Arial";
  context.fillText((squadName || "My VOWLY squad").slice(0, 42), 76, 1260);
  context.fillStyle = "#D95D39";
  context.font = "800 29px Arial";
  context.fillText("YOUR TURN TO SHOW UP", 76, 1570);
  context.fillStyle = "#868C98";
  context.font = "600 24px Arial";
  context.fillText("vowly-ochre.vercel.app", 76, 1820);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "vowly-day-" + streak + "-milestone.png";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

export function MilestoneShareBar(props: Props) {
  const [copied, setCopied] = useState(false);
  const milestone = [7, 14, 30, 100].includes(props.currentStreak);
  if (!milestone && !props.graceShieldUnlocked) return null;

  const headline = props.graceShieldUnlocked ? "Grace Shield unlocked" : "Day " + props.currentStreak + " milestone";
  const path = props.squadCode ? "/join/" + encodeURIComponent(props.squadCode) : "/auth";

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.origin + path);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function shareWhatsApp() {
    const url = window.location.origin + path;
    const message = "I just reached " + headline + " on VOWLY. Join my squad and keep your word with us: " + url;
    window.open("https://wa.me/?text=" + encodeURIComponent(message), "_blank", "noopener,noreferrer");
  }

  return (
    <section className="surface-card rounded-2xl border border-[#D95D39]/20 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D95D39]/10 text-[#D95D39]"><Flame size={19} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-black tracking-[.16em] text-[#D95D39]">MILESTONE SHARE</p>
          <p className="mt-1 text-sm font-extrabold text-[#111315]">{headline}</p>
          <p className="mt-1 text-[11px] leading-5 text-[#525866]">Mark the progress, then invite someone to make a promise alongside you.</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button type="button" onClick={shareWhatsApp} className="btn-primary inline-flex min-h-10 items-center justify-center gap-2 rounded-xl text-xs font-bold"><MessageCircle size={14} /> Share on WhatsApp</button>
        <button type="button" onClick={() => void copyInvite()} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#111315]/10 bg-white text-xs font-bold text-[#111315]">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy Invite Link"}</button>
        <button type="button" onClick={() => exportMilestone(props.currentStreak, props.squadName)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#111315]/10 bg-white text-xs font-bold text-[#111315]"><Download size={14} /> Download Story Card</button>
      </div>
    </section>
  );
}

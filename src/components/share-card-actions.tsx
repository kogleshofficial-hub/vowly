"use client";

import { useState } from "react";
import { Download, Share2 } from "lucide-react";

export type ShareCardData = {
  username: string;
  xpEarned: number;
  proofDate: string;
  currentStreak: number;
  rankTier: string;
  aiAssessed: boolean;
};

export function ShareCardActions({ card }: { card: ShareCardData }) {
  const [message, setMessage] = useState("");

  function drawCard(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image export is not available in this browser.");
    const background = ctx.createLinearGradient(0, 0, 1080, 1920);
    background.addColorStop(0, "#171a12");
    background.addColorStop(0.48, "#09090b");
    background.addColorStop(1, "#121215");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.strokeStyle = "rgba(163,230,53,.28)";
    ctx.lineWidth = 3;
    ctx.strokeRect(54, 54, 972, 1812);
    ctx.fillStyle = "#a3e635";
    ctx.font = "800 48px Arial";
    ctx.fillText("VOWLY.", 104, 150);

    ctx.fillStyle = "rgba(163,230,53,.10)";
    ctx.beginPath();
    ctx.arc(830, 670, 300, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#a3e635";
    ctx.font = "700 26px Arial";
    ctx.fillText(card.aiAssessed ? "AI-ASSESSED CHECK-IN" : "CHECK-IN RECORDED", 104, 600);

    ctx.fillStyle = "#fafafa";
    ctx.font = "900 104px Arial";
    ctx.fillText("I KEPT", 104, 760);
    ctx.fillText("MY VOW.", 104, 880);

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "500 36px Arial";
    ctx.fillText("One small promise, kept today.", 104, 960);

    ctx.fillStyle = "#f59e0b";
    ctx.font = "900 170px Arial";
    ctx.fillText(String(card.currentStreak), 104, 1290);
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "600 32px Arial";
    ctx.fillText("DAY STREAK", 104, 1350);

    ctx.fillStyle = "#a3e635";
    ctx.font = "900 72px Arial";
    ctx.fillText(`+${card.xpEarned} XP`, 104, 1510);
    ctx.fillStyle = "#fafafa";
    ctx.font = "700 40px Arial";
    ctx.fillText(card.username.slice(0, 28), 104, 1640);
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "500 28px Arial";
    ctx.fillText(`${card.rankTier}  ·  ${card.proofDate}`, 104, 1700);

    ctx.fillStyle = "#71717a";
    ctx.font = "700 22px Arial";
    ctx.fillText("KEEP THE PROMISE. TOGETHER.", 104, 1790);
    return canvas;
  }

  async function exportPng() {
    setMessage("");
    try {
      const canvas = drawCard();
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not create PNG.")), "image/png");
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `vowly-streak-${card.proofDate}.png`;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage("Share card exported as PNG.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not export the image.");
    }
  }

  async function shareCard() {
    setMessage("");
    try {
      const canvas = drawCard();
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not create PNG.")), "image/png");
      });
      const file = new File([blob], `vowly-streak-${card.proofDate}.png`, { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: "My VOWLY check-in", files: [file] });
      } else {
        await exportPng();
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage(error instanceof Error ? error.message : "Sharing is unavailable.");
    }
  }

  return <div className="mt-5 space-y-2">
    <div className="grid grid-cols-2 gap-2">
      <button onClick={exportPng} className="inline-flex items-center justify-center gap-2 rounded-xl bg-lime py-3 text-xs font-bold text-ink"><Download size={15} /> Download PNG</button>
      <button onClick={shareCard} className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 py-3 text-xs font-semibold"><Share2 size={15} /> Share card</button>
    </div>
    {message && <p role="status" className="text-center text-xs text-zinc-400">{message}</p>}
  </div>;
}

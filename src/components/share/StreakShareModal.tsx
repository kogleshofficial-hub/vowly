"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Loader2, Share2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  proofId: string;
  streak: number;
  habitTitle: string;
  squadName: string;
  multiplier: number;
  initialToken?: string | null;
};

function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const sourceRatio = image.naturalWidth / image.naturalHeight;
  const targetRatio = width / height;
  let sx = 0;
  let sy = 0;
  let sw = image.naturalWidth;
  let sh = image.naturalHeight;
  if (sourceRatio > targetRatio) {
    sw = image.naturalHeight * targetRatio;
    sx = (image.naturalWidth - sw) / 2;
  } else {
    sh = image.naturalWidth / targetRatio;
    sy = (image.naturalHeight - sh) / 2;
  }
  context.drawImage(image, sx, sy, sw, sh, x, y, width, height);
}

function drawStoryCard(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  props: Props,
) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable in this browser.");

  canvas.width = 1080;
  canvas.height = 1920;
  const background = context.createLinearGradient(0, 0, 1080, 1920);
  background.addColorStop(0, "#111827");
  background.addColorStop(0.48, "#09090b");
  background.addColorStop(1, "#18181b");
  context.fillStyle = background;
  context.fillRect(0, 0, 1080, 1920);

  const glow = context.createRadialGradient(540, 450, 20, 540, 450, 850);
  glow.addColorStop(0, "rgba(163,230,53,0.22)");
  glow.addColorStop(1, "rgba(163,230,53,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, 1080, 1250);

  context.fillStyle = "#fafafa";
  context.font = "900 42px Arial, Helvetica, sans-serif";
  context.fillText("VOWLY", 82, 112);
  context.fillStyle = "#a3e635";
  context.fillRect(250, 76, 9, 38);
  context.fillStyle = "#a3e635";
  context.font = "800 25px Arial, Helvetica, sans-serif";
  context.fillText("DAILY PROOF", 82, 208);

  context.fillStyle = "#d9f99d";
  context.font = "900 68px Arial, Helvetica, sans-serif";
  context.fillText(`🔥 DAY ${Math.max(1, props.streak)} STREAK`, 82, 302);

  context.save();
  context.beginPath();
  context.roundRect(72, 390, 936, 1070, 44);
  context.clip();
  drawCover(context, image, 72, 390, 936, 1070);
  const photoShade = context.createLinearGradient(0, 390, 0, 1460);
  photoShade.addColorStop(0, "rgba(0,0,0,0.05)");
  photoShade.addColorStop(0.62, "rgba(0,0,0,0.02)");
  photoShade.addColorStop(1, "rgba(0,0,0,0.58)");
  context.fillStyle = photoShade;
  context.fillRect(72, 390, 936, 1070);
  context.restore();

  context.strokeStyle = "rgba(163,230,53,0.6)";
  context.lineWidth = 3;
  context.beginPath();
  context.roundRect(72, 390, 936, 1070, 44);
  context.stroke();

  context.fillStyle = "#fafafa";
  context.font = "900 62px Arial, Helvetica, sans-serif";
  const habit = props.habitTitle.trim().slice(0, 52) || "My daily habit";
  context.fillText(habit, 82, 1570, 910);
  context.fillStyle = "#a1a1aa";
  context.font = "600 32px Arial, Helvetica, sans-serif";
  context.fillText(props.squadName.trim().slice(0, 44), 82, 1640, 760);

  context.fillStyle = "#09090b";
  context.beginPath();
  context.roundRect(820, 1590, 188, 88, 22);
  context.fill();
  context.fillStyle = "#a3e635";
  context.font = "900 42px Arial, Helvetica, sans-serif";
  context.textAlign = "center";
  context.fillText(`${Number(props.multiplier).toFixed(1)}x`, 914, 1648);
  context.textAlign = "left";

  context.fillStyle = "#a3e635";
  context.beginPath();
  context.roundRect(82, 1712, 320, 68, 34);
  context.fill();
  context.fillStyle = "#09090b";
  context.font = "900 25px Arial, Helvetica, sans-serif";
  context.fillText("✓ VERIFIED LIVE", 112, 1756);

  context.strokeStyle = "rgba(255,255,255,0.14)";
  context.beginPath();
  context.moveTo(82, 1822);
  context.lineTo(998, 1822);
  context.stroke();
  context.fillStyle = "#71717a";
  context.font = "600 22px Arial, Helvetica, sans-serif";
  context.fillText("VOWLY · Prove Your Word · vowly-ochre.vercel.app", 82, 1870);
}

export function StreakShareModal(props: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareToken, setShareToken] = useState(props.initialToken ?? null);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let objectUrl = "";
    async function render() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/proof-image/${encodeURIComponent(props.proofId)}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Your proof photo could not be loaded for sharing.");
        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("The proof photo could not be decoded."));
          image.src = objectUrl;
        });
        if (!cancelled && canvasRef.current) {
          drawStoryCard(canvasRef.current, image, {
            proofId: props.proofId,
            streak: props.streak,
            habitTitle: props.habitTitle,
            squadName: props.squadName,
            multiplier: props.multiplier,
            initialToken: props.initialToken,
          });
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not create the story card.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void render();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, props.proofId, props.streak, props.habitTitle, props.squadName, props.multiplier]);

  function download() {
    const canvas = canvasRef.current;
    if (!canvas || loading || error) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setError("The PNG could not be exported. Try again in this browser.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `vowly-streak-${new Date().toISOString().slice(0, 10)}.png`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  async function copyLink() {
    setError("");
    try {
      let token = shareToken;
      if (!token) {
        const { data, error: rpcError } = await createClient().rpc("create_proof_share_link", {
          p_proof_id: props.proofId,
        });
        if (rpcError || typeof data !== "string") throw rpcError ?? new Error("A share link could not be created.");
        token = data;
        setShareToken(token);
      }
      const url = `${window.location.origin}/share/${token}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not copy the public link.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-lime/25 bg-lime/[0.07] px-3 py-2.5 text-[11px] font-bold text-lime transition active:scale-95"
      >
        <Share2 size={14} /> Share Story Card
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Share your VOWLY story card">
          <div className="my-auto w-full max-w-md rounded-3xl border border-zinc-700 bg-[#111114] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-black tracking-[.16em] text-lime">VOWLY STORY CARD</p>
                <p className="mt-1 text-[10px] text-zinc-500">A vertical 9:16 card for your story.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close share modal" className="rounded-full border border-zinc-700 p-2 text-zinc-400"><X size={16} /></button>
            </div>
            <div className="mx-auto w-full max-w-[270px] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950" style={{ aspectRatio: "9 / 16" }}>
              <canvas ref={canvasRef} width={1080} height={1920} className="h-full w-full object-contain" />
            </div>
            {loading && <p className="mt-3 flex items-center justify-center gap-2 text-xs text-zinc-400"><Loader2 size={14} className="animate-spin" /> Building your story card...</p>}
            {error && <p role="alert" className="mt-3 rounded-xl border border-red-500/30 p-3 text-xs text-red-300">{error}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" disabled={loading || Boolean(error)} onClick={download} className="inline-flex items-center justify-center gap-2 rounded-xl bg-lime py-3 text-xs font-black text-ink disabled:opacity-40"><Download size={15} /> Download Image</button>
              <button type="button" disabled={loading} onClick={copyLink} className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 py-3 text-xs font-bold disabled:opacity-40">{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Copied" : "Copy Link"}</button>
            </div>
            <p className="mt-3 text-center text-[10px] leading-5 text-zinc-600">Your photo stays private unless you choose to share it yourself. The copied public link shares a progress summary, not the photo.</p>
          </div>
        </div>
      )}
    </>
  );
}

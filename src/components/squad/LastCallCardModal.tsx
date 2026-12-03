"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Megaphone, X } from "lucide-react";

export type LastCallMember = {
  username: string;
  displayName: string;
  checkedIn: boolean;
};

type Props = {
  squadName: string;
  squadCode: string;
  streak: number;
  members: LastCallMember[];
  targetUsername: string;
  targetName: string;
};

function countdownToMidnight(now: number): string {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const seconds = Math.max(0, Math.floor((midnight.getTime() - now) / 1000));
  return String(Math.floor(seconds / 3600)).padStart(2, "0") + ":" +
    String(Math.floor((seconds % 3600) / 60)).padStart(2, "0") + ":" +
    String(seconds % 60).padStart(2, "0");
}

function drawCallOut(
  canvas: HTMLCanvasElement,
  props: Props,
  countdown: string,
  targetUsername: string,
) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image export is unavailable in this browser.");
  canvas.width = 1200;
  canvas.height = 1500;
  context.fillStyle = "#FAF9F6";
  context.fillRect(0, 0, 1200, 1500);
  context.fillStyle = "#111315";
  context.fillRect(0, 0, 1200, 300);
  context.fillStyle = "#D95D39";
  context.fillRect(0, 294, 1200, 6);

  context.fillStyle = "#FAF9F6";
  context.font = "800 31px Arial";
  context.fillText("VOWLY · SQUAD CHECK-IN", 76, 88);
  context.font = "900 54px Arial";
  context.fillText("SQUAD STREAK AT RISK", 76, 180);
  context.fillStyle = "#F3B7A4";
  context.font = "800 35px Arial";
  context.fillText(String(props.streak) + " DAYS", 76, 246);

  context.fillStyle = "#525866";
  context.font = "700 23px Arial";
  context.fillText((props.squadName || "Your squad").toUpperCase().slice(0, 48), 76, 370);
  context.fillStyle = "#111315";
  context.font = "800 29px Arial";
  context.fillText("TODAY'S CHECKLIST", 76, 430);

  props.members.slice(0, 4).forEach((member, index) => {
    const y = 470 + index * 145;
    const isTarget = member.username.toLowerCase() === targetUsername.toLowerCase();
    context.fillStyle = isTarget ? "rgba(217,93,57,0.13)" : "#FFFFFF";
    context.fillRect(68, y, 1064, 118);
    context.strokeStyle = "rgba(17,19,21,0.10)";
    context.strokeRect(68, y, 1064, 118);
    context.fillStyle = member.checkedIn ? "#15803D" : "#D95D39";
    context.beginPath();
    context.arc(132, y + 59, 25, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#FFFFFF";
    context.font = "900 29px Arial";
    context.fillText(member.checkedIn ? "✓" : "!", 122, y + 70);
    context.fillStyle = "#111315";
    context.font = "800 26px Arial";
    context.fillText(member.displayName.slice(0, 30), 190, y + 48, 820);
    context.fillStyle = member.checkedIn ? "#15803D" : "#B94B2D";
    context.font = "700 19px Arial";
    context.fillText(member.checkedIn ? "CHECKED IN" : ("@" + member.username + " · YOUR TURN"), 190, y + 84, 820);
  });

  context.fillStyle = "#111315";
  context.font = "800 25px Arial";
  context.fillText("TIME LEFT BEFORE MIDNIGHT", 76, 1130);
  context.fillStyle = "#D95D39";
  context.font = "900 70px Arial";
  context.fillText(countdown, 76, 1220);
  context.fillStyle = "#525866";
  context.font = "600 22px Arial";
  context.fillText("Don't break the chain · vowly-ochre.vercel.app", 76, 1400);
}

export function LastCallCardModal(props: Props) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const checkedInCount = props.members.filter((member) => member.checkedIn).length;
  const pending = props.members.filter((member) => !member.checkedIn);
  const targetUsername = props.targetUsername.replace(/^@/, "");
  const countdown = now === null ? "--:--:--" : countdownToMidnight(now);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!open || !mounted) return;
    let timer = 0;
    const frame = window.requestAnimationFrame(() => {
      setNow(Date.now());
      timer = window.setInterval(() => setNow(Date.now()), 1000);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (timer) window.clearInterval(timer);
    };
  }, [open, mounted]);

  useEffect(() => {
    if (!open || !mounted || !canvasRef.current || now === null) return;
    const frame = window.requestAnimationFrame(() => {
      try {
        if (canvasRef.current) drawCallOut(canvasRef.current, props, countdown, targetUsername);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not prepare the call-out card.");
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, mounted, now, countdown, props, targetUsername]);

  if (checkedInCount < 1 || pending.length < 1) return null;

  function download() {
    const canvas = canvasRef.current;
    if (!canvas || now === null) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setError("The call-out image could not be exported.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "vowly-last-call-" + targetUsername + ".png";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  async function copyCallOut() {
    setError("");
    const invite = window.location.origin + "/join/" + encodeURIComponent(props.squadCode);
    const remainingPhrase = pending.length === 1
      ? ", you're the last one left before our "
      : ", your check-in is still pending before our ";
    const message = checkedInCount + "/" + props.members.length +
      " of us already checked in on VOWLY. @" + targetUsername +
      remainingPhrase + props.streak + "-day streak resets. " + invite;
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Clipboard access is unavailable in this browser.");
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#D95D39]/25 bg-[#D95D39]/[0.07] px-2.5 py-1.5 text-[10px] font-bold text-[#B94B2D] active:translate-y-px">
        <Megaphone size={13} /> Send Last-Call Card
      </button>
      {open && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-[#111315]/80 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Send squad last-call card">
          <div className="my-auto w-full max-w-md rounded-3xl border border-[#111315]/10 bg-[#FAF9F6] p-4 text-[#111315] shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black tracking-[.15em] text-[#D95D39]">SQUAD LAST CALL</p>
                <p className="mt-1 text-[10px] text-[#525866]">{checkedInCount}/{props.members.length} checked in · {props.squadName}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close last-call card" className="rounded-full border border-[#111315]/10 p-2 text-[#525866]"><X size={15} /></button>
            </div>
            <div className="mx-auto w-full max-w-[290px] overflow-hidden rounded-xl border border-[#111315]/10 bg-white" style={{ aspectRatio: "4 / 5" }}>
              <canvas ref={canvasRef} width={1200} height={1500} className="h-full w-full object-contain" />
            </div>
            {error && <p role="alert" className="mt-3 rounded-xl border border-red-500/20 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
            <p className="mt-3 text-center font-mono text-xl font-black tabular-nums text-[#D95D39]">{countdown}</p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" disabled={now === null} onClick={download} className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold disabled:opacity-40"><Download size={15} /> Download Image to Tag Friend</button>
              <button type="button" onClick={() => void copyCallOut()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#111315]/10 bg-white py-3 text-xs font-bold">{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Text Copied" : "Copy WhatsApp / IG Call-Out Text"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

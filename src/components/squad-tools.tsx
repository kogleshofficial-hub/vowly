"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Check, Copy, Send, Zap } from "lucide-react";

type InviteButtonsProps = { code: string; squadName: string };

export function InviteButtons({ code }: InviteButtonsProps) {
  const [copied, setCopied] = useState(false);

  function challengeUrl() {
    return `${window.location.origin}/join/${encodeURIComponent(code.toUpperCase())}`;
  }

  function message() {
    return `Join my VOWLY squad and help us keep our daily promises. Your spot is here: ${challengeUrl()}`;
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(message());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function copyCommentCta() {
    try {
      await navigator.clipboard.writeText('Comment "VOW" and I will send you the last open spot: ' + challengeUrl());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function shareVia(service: "whatsapp" | "telegram") {
    const url = challengeUrl();
    const text = `I just locked in a 7-day habit vow on VOWLY. Join my squad and prove you won't break the chain:`;
    const target = service === "whatsapp"
      ? `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`
      : `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    window.open(target, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="mt-3 space-y-2">
      <button
        type="button"
        onClick={copyInvite}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lime py-3.5 text-xs font-black text-ink transition active:scale-[.99]"
      >
        <Zap size={15} />
        {copied ? "Challenge link copied" : "Challenge a Friend"}
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={copyInvite} className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-700 py-3 text-xs font-semibold">
          {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy invite"}
        </button>
        <button onClick={() => shareVia("whatsapp")} className="rounded-xl border border-zinc-700 py-3 text-xs font-semibold">
          WhatsApp
        </button>
        <button onClick={() => shareVia("telegram")} className="col-span-2 inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-700 py-3 text-xs font-semibold">
          <Send size={13} /> Telegram
        </button>
        <button onClick={copyCommentCta} className="col-span-2 rounded-xl border border-[#D95D39]/25 bg-[#D95D39]/[0.07] py-3 text-xs font-bold text-[#B94B2D]">
          {copied ? "Copied" : "Copy Reel / Comment-to-Join CTA"}
        </button>
      </div>
    </div>
  );
}

type DeadlineTickerProps = { deadlineHour: number; completed: boolean; notificationsEnabled?: boolean };

export function DeadlineTicker({ deadlineHour, completed, notificationsEnabled = false }: DeadlineTickerProps) {
  const [now, setNow] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const notified = useRef<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const initial = window.setTimeout(() => setNow(Date.now()), 0);
    const permissionCheck = window.setTimeout(() => {
      setPermission("Notification" in window ? Notification.permission : "unsupported");
    }, 0);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
      window.clearTimeout(initial);
      window.clearTimeout(permissionCheck);
    };
  }, []);

  const deadline = now === null ? null : (() => {
    const date = new Date(now);
    date.setHours(deadlineHour, 0, 0, 0);
    return date.getTime();
  })();
  const remaining = deadline === null || now === null ? null : deadline - now;
  const expired = remaining !== null && remaining <= 0;
  const seconds = remaining === null ? 0 : Math.max(0, Math.floor(remaining / 1000));
  const countdown = `${String(Math.floor(seconds / 3600)).padStart(2, "0")}h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}m ${String(seconds % 60).padStart(2, "0")}s`;

  useEffect(() => {
    if (!notificationsEnabled || completed || remaining === null || remaining <= 0 || remaining > 30 * 60 * 1000 || permission !== "granted") return;
    const today = new Date().toLocaleDateString("en-CA");
    if (notified.current === today) return;
    notified.current = today;
    new Notification("VOWLY check-in reminder", { body: "Your daily check-in window is nearing its end. You can still make time for your habit." });
  }, [completed, notificationsEnabled, permission, remaining]);

  async function enableReminder() {
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch {
      setPermission("denied");
    }
  }

  return (
    <section className="surface-card mt-4 rounded-2xl border-amber/20 bg-[linear-gradient(135deg,rgba(245,158,11,.08),transparent_70%),#111114] p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold tracking-[.16em] text-amber">TODAY&apos;S CHECK-IN WINDOW</span>
        {completed ? <span className="text-xs font-semibold text-lime">Completed</span> : <span className="font-mono text-[10px] text-zinc-400">LOCAL TIME</span>}
      </div>
      {completed ? <p className="mt-2 text-sm text-zinc-300">Your check-in is in. Your personal progress is saved.</p> :
        expired ? <p className="mt-2 text-sm text-zinc-300">Today&apos;s target time has passed. You can still check in and keep moving.</p> :
        <><p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-amber">{mounted ? countdown : "--:--:--"}</p><p className="mt-1 text-xs text-zinc-500">Time remaining until your selected daily deadline.</p></>}
      {!completed && !expired && notificationsEnabled && permission === "default" &&
        <button onClick={enableReminder} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300"><Bell size={14} /> Enable browser reminder</button>}
      {permission === "granted" && !completed && <p className="mt-2 text-[10px] text-zinc-600">Reminder works while VOWLY is open in this browser.</p>}
      {permission === "unsupported" && <p className="mt-2 text-[10px] text-zinc-600">Browser notifications are unavailable on this device.</p>}
      {permission === "denied" && <p className="mt-2 text-[10px] text-zinc-600">Browser notifications are blocked in this browser&apos;s settings.</p>}
    </section>
  );
}

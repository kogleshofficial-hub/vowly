"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Camera } from "lucide-react";

export function InAppReminderBanner({
  enabled,
  reminderTime,
  completed,
}: {
  enabled: boolean;
  reminderTime: string;
  completed: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [due, setDue] = useState(false);
  const notifiedFor = useRef("");

  useEffect(() => {
    let active = true;
    const update = () => {
      if (!active) return;
      const now = new Date();
      const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
      const dueNow = now.toTimeString().slice(0, 5) >= reminderTime;
      setDue(Boolean(enabled && !completed && dueNow));
      if (enabled && !completed && dueNow && notifiedFor.current !== day) {
        notifiedFor.current = day;
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("VOWLY daily check-in", {
            body: "Your reminder time has arrived. Keep your promise at your own pace.",
          });
        }
      }
    };
    const frame = window.requestAnimationFrame(() => {
      setMounted(true);
      update();
    });
    const timer = window.setInterval(update, 60000);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, [completed, enabled, reminderTime]);

  if (!mounted || !due) return null;

  return (
    <section role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D95D39]/20 bg-[#FAF9F6] p-3.5 text-[#111315]">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D39]/[0.09] text-[#D95D39]"><Bell size={17} strokeWidth={1.75} /></span>
        <div>
          <p className="text-xs font-extrabold">A small reminder for today</p>
          <p className="mt-0.5 text-[10px] text-[#525866]">Your check-in time is here. One small step is enough.</p>
        </div>
      </div>
      <Link href="/verify" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-3 py-2 text-[10px] font-extrabold text-white">
        <Camera size={13} strokeWidth={1.75} /> Check in
      </Link>
    </section>
  );
}

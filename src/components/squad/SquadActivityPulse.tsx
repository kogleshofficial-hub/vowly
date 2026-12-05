"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, CheckCircle2, Heart, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

export type SquadActivityEvent = {
  id: string;
  kind: "checkin" | "comeback" | "pact" | "encouragement";
  title: string;
  detail: string;
  createdAt: string;
};

function relativeTime(value: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + "m ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + "h ago";
  return Math.floor(hours / 24) + "d ago";
}

export function SquadActivityPulse({
  squadId,
  initialEvents,
}: {
  squadId: string;
  initialEvents: SquadActivityEvent[];
}) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let channel: RealtimeChannel | null = null;
    let active = true;
    const initialFrame = window.requestAnimationFrame(() => {
      if (active) setNow(Date.now());
    });
    const timer = window.setInterval(() => {
      if (active) setNow(Date.now());
    }, 60000);
    const refreshTimer = window.setInterval(() => {
      if (active) router.refresh();
    }, 30000);
    const db = createClient();
    channel = db.channel("vowly-squad-pulse-" + squadId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "daily_proofs",
        filter: "squad_id=eq." + squadId,
      }, () => {
        if (active) router.refresh();
      })
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "squad_members",
        filter: "squad_id=eq." + squadId,
      }, () => {
        if (active) router.refresh();
      })
      .subscribe();

    return () => {
      active = false;
      window.cancelAnimationFrame(initialFrame);
      window.clearInterval(timer);
      window.clearInterval(refreshTimer);
      if (channel) void db.removeChannel(channel);
    };
  }, [mounted, router, squadId]);

  return (
    <section className="mb-4 border-b border-[#111315]/[0.08] pb-4 text-[#111315]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity size={16} strokeWidth={1.75} className="text-[#D95D39]" />
          <h2 className="text-xs font-extrabold">Squad Activity Pulse</h2>
        </div>
        <span className="text-[9px] font-semibold tracking-[.1em] text-[#868C98]">LIVE</span>
      </div>
      {initialEvents.length > 0 ? (
        <div className="mt-3 space-y-2.5">
          {initialEvents.slice(0, 5).map((event) => (
            <div key={event.id} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F3F2EE] text-[#D95D39]">
                {event.kind === "pact" ? <ShieldCheck size={14} strokeWidth={1.75} /> : event.kind === "encouragement" ? <Heart size={14} strokeWidth={1.75} /> : <CheckCircle2 size={14} strokeWidth={1.75} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold text-[#33383F]">{event.title}</p>
                <p className="mt-0.5 truncate text-[9px] text-[#868C98]">{event.detail}</p>
              </div>
              <span className="shrink-0 pt-0.5 font-mono text-[9px] tabular-nums text-[#868C98]">
                {mounted ? relativeTime(event.createdAt, now) : "recently"}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-[#F3F2EE] px-3 py-3 text-[10px] text-[#525866]">Your squad activity will appear here as people check in and sign the Pact.</p>
      )}
    </section>
  );
}

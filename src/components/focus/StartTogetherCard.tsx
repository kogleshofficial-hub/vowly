"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Focus, Users, X } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Session = {
  id: string; squad_id: string | null; host_id: string; activity_title: string;
  duration_minutes: number; room_scope: "squad" | "open_community";
  starts_at: string; ends_at: string; status: "active" | "completed";
};
type Participant = { id: string; session_id: string; user_id: string; personal_goal: string | null; left_at: string | null };
type PeerProfile = { name: string; avatarUrl: string | null };

export function StartTogetherCard({ squadId, userId, habitTitle, alreadyCheckedIn }: {
  squadId: string | null; userId: string; habitTitle: string; alreadyCheckedIn: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(0);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [peerProfiles, setPeerProfiles] = useState<Record<string, PeerProfile>>({});
  const [open, setOpen] = useState(false);
  const [activity, setActivity] = useState(habitTitle || "20-minute focus session");
  const [duration, setDuration] = useState(20);
  const [scope, setScope] = useState<"squad" | "open_community">("open_community");
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const recentCutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data } = await db.from("focus_sessions")
      .select("*")
      .in("status", ["active", "completed"])
      .gte("ends_at", recentCutoff)
      .order("starts_at", { ascending: false })
      .limit(30);
    const visible = ((data ?? []) as Session[]).filter((session) => session.room_scope === "open_community" || (squadId && session.squad_id === squadId));
    setSessions(visible);
    const ids = visible.map((session) => session.id);
    let rosterRows: Participant[] = [];
    if (ids.length) {
      const { data: roster } = await db.from("focus_session_participants").select("id,session_id,user_id,personal_goal,left_at").in("session_id", ids);
      rosterRows = (roster ?? []) as Participant[];
      setParticipants(rosterRows);
    } else {
      setParticipants([]);
    }

    const profileIds = [...new Set([...visible.map((session) => session.host_id), ...rosterRows.map((person) => person.user_id)])];
    if (squadId && profileIds.length) {
      const { data: peers } = await db.from("squad_peer_profiles")
        .select("user_id,username,display_name,avatar_url")
        .in("user_id", profileIds);
      const mapped: Record<string, PeerProfile> = {};
      for (const peer of peers ?? []) {
        mapped[peer.user_id] = {
          name: peer.display_name || peer.username || "VOWLY member",
          avatarUrl: peer.avatar_url,
        };
      }
      setPeerProfiles(mapped);
    } else {
      setPeerProfiles({});
    }
  }, [squadId]);

  useEffect(() => {
    let active = true;
    let channel: RealtimeChannel | null = null;
    const frame = window.requestAnimationFrame(() => { setMounted(true); setNow(Date.now()); void load(); });
    const tick = window.setInterval(() => { if (active) setNow(Date.now()); }, 1000);
    const db = createClient();
    channel = db.channel("start-together-" + (squadId ?? "community"))
      .on("postgres_changes", { event: "*", schema: "public", table: "focus_sessions" }, () => { if (active) void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "focus_session_participants" }, () => { if (active) void load(); })
      .subscribe();
    return () => { active = false; window.cancelAnimationFrame(frame); window.clearInterval(tick); if (channel) void db.removeChannel(channel); };
  }, [load, squadId]);

  const mine = participants.find((participant) => participant.user_id === userId && !participant.left_at);
  const activeSession = useMemo(
    () => sessions.find((session) => session.id === mine?.session_id) ?? sessions[0] ?? null,
    [sessions, mine?.session_id],
  );
  const roster = activeSession ? participants.filter((participant) => participant.session_id === activeSession.id && !participant.left_at) : [];
  const remaining = activeSession && mounted ? Math.max(0, Math.ceil((Date.parse(activeSession.ends_at) - now) / 1000)) : 0;
  const timer = String(Math.floor(remaining / 60)).padStart(2, "0") + ":" + String(remaining % 60).padStart(2, "0");
  const hostName = activeSession
    ? activeSession.host_id === userId
      ? "You"
      : peerProfiles[activeSession.host_id]?.name ?? "A VOWLY member"
    : "";

  const completionSessionId = activeSession?.id ?? null;
  const completionHostId = activeSession?.host_id ?? null;
  const completionStatus = activeSession?.status ?? null;
  useEffect(() => {
    if (!mounted || !completionSessionId || completionStatus !== "active" || remaining > 0 || completionHostId !== userId) return;
    void createClient()
      .from("focus_sessions")
      .update({ status: "completed" })
      .eq("id", completionSessionId)
      .eq("host_id", userId)
      .eq("status", "active");
  }, [mounted, completionSessionId, completionStatus, remaining, completionHostId, userId]);
  const sessionComplete = Boolean(activeSession && (activeSession.status === "completed" || (mounted && remaining === 0)));

  async function start() {
    if (busy || !activity.trim()) return;
    setBusy(true); setError("");
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) { setError("Sign in again to start a session."); setBusy(false); return; }
    const startAt = new Date().toISOString();
    const endAt = new Date(Date.now() + duration * 60000).toISOString();
    const { data: created, error: createError } = await db.from("focus_sessions").insert({
      squad_id: scope === "squad" ? squadId : null, host_id: user.id, activity_title: activity.trim(),
      duration_minutes: duration, room_scope: scope, starts_at: startAt, ends_at: endAt, status: "active",
    }).select("*").single();
    if (createError || !created) { setError(createError?.message ?? "Could not start the session."); setBusy(false); return; }
    const { error: joinError } = await db.from("focus_session_participants").insert({ session_id: created.id, user_id: user.id, personal_goal: goal.trim() || null });
    if (joinError) setError(joinError.message);
    setOpen(false); await load(); setBusy(false);
  }

  async function join(sessionId: string) {
    setBusy(true); setError("");
    const db = createClient();
    const { data: existing } = await db.from("focus_session_participants").select("id").eq("session_id", sessionId).eq("user_id", userId).maybeSingle();
    const result = existing
      ? await db.from("focus_session_participants").update({ left_at: null, personal_goal: goal.trim() || null }).eq("id", existing.id)
      : await db.from("focus_session_participants").insert({ session_id: sessionId, user_id: userId, personal_goal: goal.trim() || null });
    if (result.error) setError(result.error.message);
    else await load();
    setBusy(false);
  }

  async function leave() {
    if (!mine) return;
    setBusy(true);
    const { error: leaveError } = await createClient().from("focus_session_participants").update({ left_at: new Date().toISOString() }).eq("id", mine.id);
    if (leaveError) setError(leaveError.message);
    else await load();
    setBusy(false);
  }

  async function sealVow() {
    window.dispatchEvent(new Event("vowly:open-checkin"));
  }

  return (
    <section className="surface-card rounded-[20px] border border-white/[0.08] p-4 text-[#F4F4F5]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Focus size={17} strokeWidth={1.75} className="text-[#D95D39]" />
          <div><p className="text-xs font-extrabold">Start Together</p><p className="text-[9px] text-[#7E8591]">Company for the first minute</p></div>
        </div>
        {!activeSession && <button type="button" onClick={() => setOpen((value) => !value)} className="tactile-button rounded-lg px-4 py-2.5 text-[10px] font-extrabold">{open ? "Close" : "Starting Now"}</button>}
      </div>
      {open && !activeSession && <div className="mt-4 space-y-3 border-t border-[#111315]/[0.08] pt-3">
        <label className="block text-[10px] font-semibold text-[#525866]">What are you starting?
          <input value={activity} onChange={(event) => setActivity(event.target.value.slice(0, 120))} maxLength={120} className="mt-1.5 min-h-10 w-full rounded-lg border border-[#111315]/10 bg-[#FAF9F6] px-3 text-xs text-[#111315]" />
        </label>
        <label className="block text-[10px] font-semibold text-[#525866]">Personal goal (optional)
          <input value={goal} onChange={(event) => setGoal(event.target.value.slice(0, 120))} maxLength={120} placeholder="Finish five practice questions" className="mt-1.5 min-h-10 w-full rounded-lg border border-[#111315]/10 bg-[#FAF9F6] px-3 text-xs text-[#111315]" />
        </label>
        <div className="flex flex-wrap gap-2">{[15,20,25,45].map((value) => <button key={value} type="button" onClick={() => setDuration(value)} className={"rounded-full border px-3 py-2 text-[10px] font-bold " + (duration === value ? "border-[#D95D39] bg-[#FDF3EF] text-[#A84123]" : "border-[#111315]/10 bg-white text-[#525866]")}>{value}m</button>)}</div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setScope("squad")} disabled={!squadId} className={"rounded-lg border px-3 py-2 text-[10px] font-semibold " + (scope === "squad" ? "border-[#D95D39] bg-[#FDF3EF] text-[#A84123]" : "border-[#111315]/10 bg-white text-[#525866]")}>Squad Only</button>
          <button type="button" onClick={() => setScope("open_community")} className={"rounded-lg border px-3 py-2 text-[10px] font-semibold " + (scope === "open_community" ? "border-[#D95D39] bg-[#FDF3EF] text-[#A84123]" : "border-[#111315]/10 bg-white text-[#525866]")}>Open to VOWLY Community</button>
        </div>
        <button type="button" disabled={busy || !activity.trim()} onClick={() => void start()} className="tactile-button flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-3 text-xs font-extrabold disabled:opacity-50">Start Focus Session</button>
      </div>}
      {activeSession && <div className="mt-4 rounded-xl bg-[#FAF9F6] p-3">
        <div className="flex items-start justify-between gap-2"><div><p className="text-[9px] font-bold tracking-wider text-[#A84123]">LIVE FOCUS · {activeSession.room_scope === "squad" ? "SQUAD" : "COMMUNITY"}</p><p className="mt-1 text-sm font-bold">{activeSession.activity_title}</p></div><span className="font-mono text-2xl font-bold tabular-nums">{timer}</span></div>
        {!mine && activeSession.status === "active" && remaining > 0 && <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#D95D39]/15 bg-white p-2.5"><p className="text-[10px] text-[#525866]">{hostName} is starting a {activeSession.duration_minutes}-minute focus session ({activeSession.activity_title}). Want to join?</p><button type="button" onClick={() => void join(activeSession.id)} disabled={busy} className="shrink-0 rounded-lg bg-[#D95D39] px-3 py-2 text-[9px] font-bold text-white">Join Session</button></div>}
        <div className="mt-3 flex items-center gap-2"><Users size={13} className="text-[#7E8591]" /><span className="text-[10px] text-[#525866]">{roster.length} focused</span></div>
        <div className="mt-2 flex flex-wrap gap-2">{roster.map((person) => {
          const peer = peerProfiles[person.user_id];
          const name = person.user_id === userId ? "You" : peer?.name ?? "VOWLY member";
          const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
          return <span key={person.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#111315]/10 bg-white px-2 py-1 text-[9px] text-[#525866]">
            <span className="relative flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EAE7E0] text-[8px] font-extrabold text-[#525866]" style={peer?.avatarUrl ? { backgroundImage: `url("${peer.avatarUrl}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>{peer?.avatarUrl ? <span className="sr-only">{initials}</span> : initials}</span>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500 signal-pulse" />
            <span className="truncate">{name} · {person.personal_goal || (person.user_id === activeSession.host_id ? "Hosting" : "Joined")}</span>
          </span>;
        })}</div>
        {sessionComplete && <p className="mt-3 text-[10px] font-semibold text-[#166534]">Session complete. Thanks for starting together.</p>}
        {!sessionComplete && roster.length <= 1 && <p className="mt-3 text-[10px] text-[#626A75]">{activeSession.room_scope === "squad" ? "In deep focus. Your squad can join while this session is active." : "In deep focus. VOWLY members can join while this session is active."}</p>}
        <div className="mt-3 flex items-center justify-between gap-3"><button type="button" onClick={() => void leave()} disabled={busy || !mine || sessionComplete} className="flex items-center gap-1 text-[10px] font-semibold text-[#7E8591]"><X size={12} /> Leave Quietly</button>{sessionComplete && mine && !alreadyCheckedIn && <button type="button" onClick={() => void sealVow()} className="tactile-button rounded-lg px-3 py-2 text-[10px] font-extrabold"><CheckCircle2 size={12} className="mr-1 inline" />Seal Today&apos;s Vow Now</button>}{sessionComplete && mine && alreadyCheckedIn && <span className="text-[10px] font-semibold text-[#166534]">Vow checked in</span>}</div>
      </div>}
      {!activeSession && !open && sessions.length > 0 && <div className="mt-3 space-y-2">{sessions.slice(0,2).map((session) => <div key={session.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF9F6] p-3"><div className="min-w-0"><p className="truncate text-[10px] font-bold">{session.activity_title}</p><p className="text-[9px] text-[#7E8591]">{session.duration_minutes}m · {session.room_scope === "squad" ? "Squad" : "Community"} session</p></div><button type="button" onClick={() => void join(session.id)} disabled={busy} className="rounded-lg border border-[#D95D39]/25 bg-white px-3 py-2 text-[9px] font-bold text-[#A84123]">Join Session</button></div>)}</div>}
      {error && <p role="alert" className="mt-2 text-[9px] text-red-700">{error}</p>}
    </section>
  );
}

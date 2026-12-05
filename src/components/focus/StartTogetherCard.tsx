"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Focus, Users, X } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Session = {
  id: string;
  squad_id: string;
  host_id: string;
  activity_title: string;
  duration_minutes: number;
  room_scope: "squad" | "open_community";
  starts_at: string;
  ends_at: string;
  status: "active" | "completed";
};
type Participant = {
  id: string;
  session_id: string;
  user_id: string;
  personal_goal: string | null;
  left_at: string | null;
};
type PeerProfile = { name: string; avatarUrl: string | null };

export function StartTogetherCard({ squadId, userId, habitTitle, alreadyCheckedIn }: {
  squadId: string | null;
  userId: string;
  habitTitle: string;
  alreadyCheckedIn: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(0);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [peerProfiles, setPeerProfiles] = useState<Record<string, PeerProfile>>({});
  const [open, setOpen] = useState(false);
  const [activity, setActivity] = useState(habitTitle || "20-minute focus session");
  const [duration, setDuration] = useState(20);
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const completionAttempt = useRef<{ sessionId: string; at: number } | null>(null);

  const load = useCallback(async () => {
    if (!squadId) {
      setSessions([]);
      setParticipants([]);
      setPeerProfiles({});
      return;
    }

    const db = createClient();
    const { error: reconcileError } = await db.rpc("reconcile_expired_focus_sessions", {
      p_squad_id: squadId,
    });
    if (reconcileError) setError(reconcileError.message);

    const recentCutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data, error: sessionError } = await db.from("focus_sessions")
      .select("*")
      .eq("squad_id", squadId)
      .eq("room_scope", "squad")
      .in("status", ["active", "completed"])
      .gte("ends_at", recentCutoff)
      .order("starts_at", { ascending: false })
      .limit(30);
    if (sessionError) {
      setError(sessionError.message);
      return;
    }

    const visible = (data ?? []) as Session[];
    setSessions(visible);
    const ids = visible.map((session) => session.id);
    let rosterRows: Participant[] = [];
    if (ids.length) {
      const { data: roster, error: rosterError } = await db.from("focus_session_participants")
        .select("id,session_id,user_id,personal_goal,left_at")
        .in("session_id", ids);
      if (rosterError) setError(rosterError.message);
      rosterRows = (roster ?? []) as Participant[];
      setParticipants(rosterRows);
    } else {
      setParticipants([]);
    }

    const profileIds = [...new Set([...visible.map((session) => session.host_id), ...rosterRows.map((person) => person.user_id)])];
    if (profileIds.length) {
      const { data: peers } = await db.from("squad_peer_profiles")
        .select("user_id,username,display_name,avatar_url")
        .in("user_id", profileIds);
      const mapped: Record<string, PeerProfile> = {};
      for (const peer of peers ?? []) {
        mapped[peer.user_id] = {
          name: peer.display_name || peer.username || "Squad member",
          avatarUrl: peer.avatar_url,
        };
      }
      setPeerProfiles(mapped);
    } else {
      setPeerProfiles({});
    }
  }, [squadId]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let active = true;
    let channel: RealtimeChannel | null = null;
    const initialFrame = window.requestAnimationFrame(() => {
      if (active) {
        setNow(Date.now());
        void load();
      }
    });
    const tick = window.setInterval(() => {
      if (active) setNow(Date.now());
    }, 1000);
    const db = createClient();
    if (squadId) {
      channel = db.channel("start-together-" + squadId)
        .on("postgres_changes", { event: "*", schema: "public", table: "focus_sessions", filter: "squad_id=eq." + squadId }, () => {
          if (active) void load();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "focus_session_participants" }, () => {
          if (active) void load();
        })
        .subscribe();
    }
    return () => {
      active = false;
      window.cancelAnimationFrame(initialFrame);
      window.clearInterval(tick);
      if (channel) void db.removeChannel(channel);
    };
  }, [load, mounted, squadId]);

  const activeSession = useMemo(() => {
    const mineActive = sessions.find((session) =>
      session.status === "active"
      && participants.some((person) => person.session_id === session.id && person.user_id === userId && !person.left_at)
    );
    if (mineActive) return mineActive;
    const squadActive = sessions.find((session) => session.status === "active");
    if (squadActive) return squadActive;
    return sessions.find((session) =>
      session.status === "completed"
      && participants.some((person) => person.session_id === session.id && person.user_id === userId && !person.left_at)
    ) ?? null;
  }, [sessions, participants, userId]);

  const mine = activeSession
    ? participants.find((participant) =>
        participant.session_id === activeSession.id
        && participant.user_id === userId
        && !participant.left_at
      )
    : undefined;
  const roster = activeSession
    ? participants.filter((participant) => participant.session_id === activeSession.id && !participant.left_at)
    : [];
  const remaining = activeSession && mounted
    ? Math.max(0, Math.ceil((Date.parse(activeSession.ends_at) - now) / 1000))
    : 0;
  const timer = String(Math.floor(remaining / 60)).padStart(2, "0")
    + ":" + String(remaining % 60).padStart(2, "0");
  const hostName = activeSession
    ? activeSession.host_id === userId
      ? "You"
      : peerProfiles[activeSession.host_id]?.name ?? "A squad member"
    : "";
  const sessionComplete = activeSession?.status === "completed";

  useEffect(() => {
    if (!mounted || !squadId || !activeSession || activeSession.status !== "active" || remaining > 0) return;
    const previous = completionAttempt.current;
    const timestamp = Date.now();
    if (previous?.sessionId === activeSession.id && timestamp - previous.at < 10000) return;

    completionAttempt.current = { sessionId: activeSession.id, at: timestamp };
    void (async () => {
      const { error: completionError } = await createClient().rpc("reconcile_expired_focus_sessions", {
        p_squad_id: squadId,
      });
      if (completionError) {
        setError(completionError.message);
        return;
      }
      await load();
    })();
  }, [mounted, squadId, activeSession, remaining, load]);

  async function start() {
    if (busy) return;
    if (!squadId) {
      setError("Create a squad or join a friend's invite before starting together.");
      return;
    }
    if (!activity.trim()) return;

    setBusy(true);
    setError("");
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user || user.id !== userId) {
      setError("Sign in again to start a session.");
      setBusy(false);
      return;
    }

    const { data: sessionId, error: createError } = await db.rpc("create_focus_session", {
      p_squad_id: squadId,
      p_activity_title: activity.trim(),
      p_duration_minutes: duration,
      p_personal_goal: goal.trim() || null,
    });
    if (createError || !sessionId) {
      setError(createError?.message ?? "Could not start the session.");
      setBusy(false);
      return;
    }

    completionAttempt.current = null;
    setOpen(false);
    setNow(Date.now());
    await load();
    setBusy(false);
  }

  async function join(sessionId: string) {
    setBusy(true);
    setError("");
    const db = createClient();
    const { data: existing, error: lookupError } = await db.from("focus_session_participants")
      .select("id,left_at")
      .eq("session_id", sessionId)
      .eq("user_id", userId)
      .maybeSingle();

    if (lookupError) {
      setError(lookupError.message);
      setBusy(false);
      return;
    }

    const result = existing
      ? existing.left_at
        ? await db.from("focus_session_participants").update({ left_at: null, personal_goal: goal.trim() || null }).eq("id", existing.id)
        : { error: null }
      : await db.from("focus_session_participants").insert({
          session_id: sessionId,
          user_id: userId,
          personal_goal: goal.trim() || null,
        });

    if (result.error) setError(result.error.message);
    else await load();
    setBusy(false);
  }

  async function leave() {
    if (!mine) return;
    setBusy(true);
    setError("");
    const { error: leaveError } = await createClient().from("focus_session_participants")
      .update({ left_at: new Date().toISOString() })
      .eq("id", mine.id);
    if (leaveError) setError(leaveError.message);
    else await load();
    setBusy(false);
  }

  function sealVow() {
    window.dispatchEvent(new Event("vowly:open-checkin"));
  }

  const canOpenComposer = !activeSession || sessionComplete;
  return (
    <section className="surface-card rounded-[20px] border border-white/[0.08] p-4 text-zinc-100">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Focus size={17} strokeWidth={1.75} className="text-lime" />
          <div>
            <p className="text-xs font-extrabold">Start Together</p>
            <p className="text-[9px] text-zinc-500">Begin a task alongside your squad</p>
          </div>
        </div>
        {canOpenComposer && squadId && (
          <button type="button" onClick={() => setOpen((value) => !value)}
            className="tactile-button rounded-lg px-4 py-2.5 text-[10px] font-extrabold">
            {open ? "Close" : sessionComplete ? "Start Another" : "Starting Now"}
          </button>
        )}
      </div>

      {!squadId && (
        <div className="mt-3 rounded-xl border border-white/[0.08] bg-[#0C0C0F] p-3">
          <p className="text-[10px] leading-5 text-zinc-400">Start a private focus room with people you know. Create a squad or join a friend&apos;s invite.</p>
          <Link href="/dashboard#squad-setup" className="mt-2 inline-flex text-[10px] font-bold text-lime underline underline-offset-4">
            Set up your squad
          </Link>
        </div>
      )}

      {open && canOpenComposer && (
        <div className="mt-4 space-y-3 border-t border-white/[0.08] pt-3">
          <label className="block text-[10px] font-semibold text-zinc-400">
            What are you starting?
            <input value={activity} onChange={(event) => setActivity(event.target.value.slice(0, 120))}
              maxLength={120} className="mt-1.5 min-h-10 w-full rounded-lg border border-white/[0.10] bg-[#0C0C0F] px-3 text-xs text-zinc-100" />
          </label>
          <label className="block text-[10px] font-semibold text-zinc-400">
            Personal goal (optional)
            <input value={goal} onChange={(event) => setGoal(event.target.value.slice(0, 120))}
              maxLength={120} placeholder="Finish five practice questions"
              className="mt-1.5 min-h-10 w-full rounded-lg border border-white/[0.10] bg-[#0C0C0F] px-3 text-xs text-zinc-100" />
          </label>
          <div className="flex flex-wrap gap-2">
            {[15, 20, 25, 45].map((value) => (
              <button key={value} type="button" onClick={() => setDuration(value)}
                aria-pressed={duration === value}
                className={"rounded-full border px-3 py-2 text-[10px] font-bold " + (duration === value
                  ? "border-lime/40 bg-lime/[0.10] text-lime"
                  : "border-white/[0.10] bg-[#0C0C0F] text-zinc-400")}>
                {value}m
              </button>
            ))}
          </div>
          <p className="text-[9px] text-zinc-500">Only active members of your private squad can join this session.</p>
          <button type="button" disabled={busy || !activity.trim()} onClick={() => void start()}
            className="tactile-button flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-3 text-xs font-extrabold disabled:opacity-50">
            {busy ? "Starting session..." : "Start Focus Session"}
          </button>
        </div>
      )}

      {activeSession && (
        <div className="mt-4 rounded-xl bg-[#0C0C0F] p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[9px] font-bold tracking-wider text-lime">SQUAD FOCUS</p>
              <p className="mt-1 text-sm font-bold">{activeSession.activity_title}</p>
            </div>
            <span className="font-mono text-2xl font-bold tabular-nums">{timer}</span>
          </div>
          {!mine && !sessionComplete && remaining > 0 && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-white/[0.10] bg-[#141418] p-2.5">
              <p className="text-[10px] text-zinc-400">{hostName} is starting a {activeSession.duration_minutes}-minute focus session. Want to join?</p>
              <button type="button" onClick={() => void join(activeSession.id)} disabled={busy}
                className="shrink-0 rounded-lg bg-lime px-3 py-2 text-[9px] font-bold text-black disabled:opacity-50">
                Join Session
              </button>
            </div>
          )}
          <div className="mt-3 flex items-center gap-2">
            <Users size={13} className="text-zinc-500" />
            <span className="text-[10px] text-zinc-400">{roster.length} focused</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {roster.map((person) => {
              const peer = peerProfiles[person.user_id];
              const name = person.user_id === userId ? "You" : peer?.name ?? "Squad member";
              const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
              return (
                <span key={person.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/[0.10] bg-[#141418] px-2 py-1 text-[9px] text-zinc-300">
                  <span className="relative flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#27272A] text-[8px] font-extrabold text-zinc-300"
                    style={peer?.avatarUrl ? { backgroundImage: `url("${peer.avatarUrl}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
                    {peer?.avatarUrl ? <span className="sr-only">{initials}</span> : initials}
                  </span>
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime signal-pulse" />
                  <span className="truncate">{name} · {person.personal_goal || (person.user_id === activeSession.host_id ? "Hosting" : "Joined")}</span>
                </span>
              );
            })}
          </div>
          {sessionComplete && <p className="mt-3 text-[10px] font-semibold text-lime">Session complete. Thanks for starting together.</p>}
          {!sessionComplete && remaining === 0 && <p className="mt-3 text-[10px] text-zinc-500">Confirming completion with the server...</p>}
          {!sessionComplete && remaining > 0 && roster.length <= 1 && (
            <p className="mt-3 text-[10px] text-zinc-500">In focus. Your squad can join while this session is active.</p>
          )}
          <div className="mt-3 flex items-center justify-between gap-3">
            <button type="button" onClick={() => void leave()} disabled={busy || !mine || sessionComplete}
              className="flex items-center gap-1 text-[10px] font-semibold text-zinc-500 disabled:opacity-40">
              <X size={12} /> Leave Quietly
            </button>
            {sessionComplete && mine && !alreadyCheckedIn && (
              <button type="button" onClick={sealVow} className="tactile-button rounded-lg px-3 py-2 text-[10px] font-extrabold">
                <CheckCircle2 size={12} className="mr-1 inline" /> Seal Today&apos;s Vow
              </button>
            )}
            {sessionComplete && mine && alreadyCheckedIn && <span className="text-[10px] font-semibold text-lime">Vow checked in</span>}
          </div>
        </div>
      )}

      {!activeSession && !open && sessions.length > 0 && (
        <div className="mt-3 space-y-2">
          {sessions.filter((session) => session.status === "active").slice(0, 2).map((session) => (
            <div key={session.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#0C0C0F] p-3">
              <div className="min-w-0">
                <p className="truncate text-[10px] font-bold">{session.activity_title}</p>
                <p className="text-[9px] text-zinc-500">{session.duration_minutes}m · Squad session</p>
              </div>
              <button type="button" onClick={() => void join(session.id)} disabled={busy}
                className="rounded-lg border border-white/[0.10] bg-[#141418] px-3 py-2 text-[9px] font-bold text-zinc-200 disabled:opacity-50">
                Join Session
              </button>
            </div>
          ))}
        </div>
      )}

      {error && <p role="alert" className="mt-2 text-[9px] text-red-300">{error}</p>}
    </section>
  );
}

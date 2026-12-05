"use client";

import { useCallback, useEffect, useState } from "react";
import { Heart, MessageCircle, Settings2 } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id: string; habit_title: string; display_name?: string | null; username?: string | null };
type Peer = { user_id: string; username: string; display_name: string | null; avatar_url: string | null };
type Pairing = { id: string; buddy_id: string; pairing_mode: "keep" | "auto_rotate" | "manual" };
type Ping = { id: string; sender_id: string; recipient_id: string; prompt_text: string; created_at: string; missed_date: string | null; kind: "ping" | "absence_notice"; handled_at: string | null };

const replies = [
  "All good. Just busy.",
  "Missed today. Back tomorrow.",
  "Taking a rest day.",
  "Need to adjust my schedule.",
  "I'd rather not talk about it right now.",
];

function previousDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

export function WeeklyBuddyCard({ squadId, userId, today, weekStartDate }: {
  squadId: string; userId: string; today: string; weekStartDate: string;
}) {
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [buddy, setBuddy] = useState<Peer | null>(null);
  const [buddyHabit, setBuddyHabit] = useState("Daily habit");
  const [checkedIn, setCheckedIn] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [buddyMissedYesterday, setBuddyMissedYesterday] = useState(false);
  const [missedDate, setMissedDate] = useState("");
  const [inbox, setInbox] = useState<Ping[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [busy, setBusy] = useState(false);
  const [pingSent, setPingSent] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const previousDay = previousDateKey(today);
    const [{ data: memberRows }, { data: currentPair }, { data: pings }] = await Promise.all([
      db.from("squad_members").select("user_id,habit_title").eq("squad_id", squadId).eq("status", "active"),
      db.from("squad_buddies").select("id,buddy_id,pairing_mode").eq("squad_id", squadId).eq("user_id", userId).eq("week_start_date", weekStartDate).maybeSingle(),
      db.from("buddy_pings").select("id,sender_id,recipient_id,prompt_text,created_at,missed_date,kind,handled_at").eq("recipient_id", userId).is("reply_text", null).is("handled_at", null).order("created_at", { ascending: false }).limit(3),
    ]);
    const roster = (memberRows ?? []) as Member[];
    const rosterIds = roster.map((member) => member.user_id);
    const { data: peerRows } = rosterIds.length
      ? await db.from("squad_peer_profiles").select("user_id,username,display_name").in("user_id", rosterIds)
      : { data: [] as { user_id: string; username: string; display_name: string | null }[] };
    const peerMap = new Map((peerRows ?? []).map((peer) => [peer.user_id, peer]));
    const namedRoster = roster.map((member) => ({ ...member, ...peerMap.get(member.user_id) }));
    setMembers(namedRoster);

    let selected = currentPair as Pairing | null;
    if (selected && !namedRoster.some((member) => member.user_id === selected?.buddy_id)) {
      selected = null;
    }
    if (selected) {
      const { data: reciprocal } = await db.from("squad_buddies")
        .select("id")
        .eq("squad_id", squadId)
        .eq("user_id", selected.buddy_id)
        .eq("buddy_id", userId)
        .eq("week_start_date", weekStartDate)
        .maybeSingle();
      if (!reciprocal) {
        const { error: repairError } = await db.rpc("set_weekly_buddy_pair", {
          p_squad_id: squadId,
          p_buddy_id: selected.buddy_id,
          p_week_start_date: weekStartDate,
          p_pairing_mode: selected.pairing_mode,
        });
        if (repairError) {
          setError(repairError.message);
          selected = null;
        } else {
          const { data: repaired } = await db.from("squad_buddies")
            .select("id,buddy_id,pairing_mode")
            .eq("squad_id", squadId)
            .eq("user_id", userId)
            .eq("week_start_date", weekStartDate)
            .maybeSingle();
          selected = repaired as Pairing | null;
        }
      }
    }
    if (!selected && namedRoster.length > 1) {
      const ordered = [...namedRoster].sort((a, b) => a.user_id.localeCompare(b.user_id));
      const ownIndex = ordered.findIndex((member) => member.user_id === userId);
      const { data: history } = await db.from("squad_buddies")
        .select("buddy_id,pairing_mode")
        .eq("squad_id", squadId)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1);
      const previous = history?.[0] as { buddy_id: string; pairing_mode: Pairing["pairing_mode"] } | undefined;
      const previousStillActive = previous && namedRoster.some((member) => member.user_id === previous.buddy_id);
      let candidate = previousStillActive && previous.pairing_mode !== "auto_rotate"
        ? namedRoster.find((member) => member.user_id === previous.buddy_id)
        : undefined;

      if (!candidate && ownIndex >= 0) {
        const weekNumber = Math.floor(Date.parse(weekStartDate + "T12:00:00.000Z") / 604800000);
        const shift = ((weekNumber % ordered.length) + ordered.length) % ordered.length;
        const rotated = [...ordered.slice(shift), ...ordered.slice(0, shift)];
        const position = rotated.findIndex((member) => member.user_id === userId);
        const pairableCount = rotated.length - (rotated.length % 2);
        const partnerIndex = position % 2 === 0 ? position + 1 : position - 1;
        if (position >= 0 && position < pairableCount && partnerIndex < pairableCount) {
          candidate = rotated[partnerIndex];
        }
      }

      if (candidate && candidate.user_id !== userId) {
        const { error: pairingError } = await db.rpc("set_weekly_buddy_pair", {
          p_squad_id: squadId,
          p_buddy_id: candidate.user_id,
          p_week_start_date: weekStartDate,
          p_pairing_mode: previous?.pairing_mode ?? "auto_rotate",
        });
        if (pairingError) {
          setError(pairingError.message);
        } else {
          const { data: inserted } = await db.from("squad_buddies")
            .select("id,buddy_id,pairing_mode")
            .eq("squad_id", squadId)
            .eq("user_id", userId)
            .eq("week_start_date", weekStartDate)
            .maybeSingle();
          selected = inserted as Pairing | null;
        }
      }
    }

    setPairing(selected);
    const buddyId = selected?.buddy_id;
    if (buddyId) {
      const [{ data: peer }, { data: proof }, { data: yesterdayBuddyStatus }, { data: sentRows }] = await Promise.all([
        db.from("squad_peer_profiles").select("user_id,username,display_name,avatar_url").eq("user_id", buddyId).maybeSingle(),
        db.from("daily_proofs").select("created_at").eq("squad_id", squadId).eq("user_id", buddyId).eq("proof_date", today).maybeSingle(),
        db.rpc("get_weekly_buddy_missed_status", {
          p_squad_id: squadId,
          p_buddy_id: buddyId,
          p_missed_date: previousDay,
        }),
        db.from("buddy_pings").select("id").eq("squad_id", squadId).eq("sender_id", userId)
          .eq("recipient_id", buddyId).eq("missed_date", previousDay).limit(1),
      ]);
      setBuddy(peer as Peer | null);
      setBuddyHabit(roster.find((member) => member.user_id === buddyId)?.habit_title ?? "Daily habit");
      setCheckedIn(Boolean(proof));
      setCheckedAt(proof?.created_at ?? null);
      setBuddyMissedYesterday(Boolean(yesterdayBuddyStatus) && !proof);
      setMissedDate(previousDay);
      setPingSent(Boolean(sentRows?.length));
    } else {
      setBuddy(null);
      setBuddyHabit("Daily habit");
      setCheckedIn(false);
      setCheckedAt(null);
      setBuddyMissedYesterday(false);
      setMissedDate(previousDay);
      setPingSent(false);
    }
    setInbox((pings ?? []) as Ping[]);
  }, [squadId, userId, today, weekStartDate]);

  useEffect(() => {
    let active = true;
    let channel: RealtimeChannel | null = null;
    const frame = window.requestAnimationFrame(() => { setMounted(true); void load(); });
    const db = createClient();
    channel = db.channel("weekly-buddy-" + squadId + "-" + userId)
      .on("postgres_changes", { event: "*", schema: "public", table: "squad_buddies", filter: "squad_id=eq." + squadId }, () => { if (active) void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "buddy_pings" }, () => { if (active) void load(); })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "daily_proofs", filter: "squad_id=eq." + squadId }, () => { if (active) void load(); })
      .subscribe();
    return () => { active = false; window.cancelAnimationFrame(frame); if (channel) void db.removeChannel(channel); };
  }, [load, squadId, userId]);

  async function sendPing() {
    if (!pairing || !buddyMissedYesterday || !missedDate || busy || pingSent) return;
    setBusy(true);
    setError("");
    const { data: { user } } = await createClient().auth.getUser();
    if (!user || user.id !== userId) {
      setError("Sign in again to send a private check-in.");
      setBusy(false);
      return;
    }
    const { error: sendError } = await createClient().rpc("send_weekly_buddy_ping", {
      p_squad_id: squadId,
      p_recipient_id: pairing.buddy_id,
      p_missed_date: missedDate,
    });
    if (sendError) setError(sendError.message);
    else {
      setPingSent(true);
      await load();
    }
    setBusy(false);
  }

  async function reply(pingId: string, replyText: string) {
    setBusy(true);
    setError("");
    const { error: replyError } = await createClient().rpc("reply_weekly_buddy_ping", {
      p_ping_id: pingId,
      p_reply_text: replyText,
    });
    if (replyError) setError(replyError.message);
    else setInbox((rows) => rows.filter((row) => row.id !== pingId));
    setBusy(false);
  }

  async function sendPingFromNotice(noticeId: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    const { error: sendError } = await createClient().rpc("send_buddy_ping_from_absence_notice", {
      p_notice_id: noticeId,
    });
    if (sendError) setError(sendError.message);
    else await load();
    setBusy(false);
  }

  async function chooseBuddy(buddyId: string, mode: Pairing["pairing_mode"]) {
    if (!buddyId || buddyId === userId || busy) return;
    setBusy(true);
    setError("");
    const { error: saveError } = await createClient().rpc("set_weekly_buddy_pair", {
      p_squad_id: squadId,
      p_buddy_id: buddyId,
      p_week_start_date: weekStartDate,
      p_pairing_mode: mode,
    });
    if (saveError) setError(saveError.message);
    else await load();
    setBusy(false);
  }

  const buddyName = buddy?.display_name || buddy?.username || "Your buddy";
  return (
    <div className="mt-4 border-t border-white/[0.08] pt-3 text-zinc-100">
      {inbox.map((ping) => ping.kind === "absence_notice" ? (
        <div key={ping.id} className="mb-3 rounded-xl border border-lime/20 bg-lime/[0.05] p-3">
          <div className="flex items-center gap-2 text-[10px] font-bold text-lime"><Heart size={13} /> Private update from your buddy</div>
          <p className="mt-1 text-sm font-semibold">{ping.prompt_text}</p>
          <p className="mt-1 text-[10px] leading-5 text-zinc-400">You can check in privately. No explanation is needed.</p>
          <button type="button" disabled={busy} onClick={() => void sendPingFromNotice(ping.id)}
            className="mt-2 rounded-lg border border-lime/25 bg-lime/[0.08] px-3 py-2 text-[10px] font-bold text-lime disabled:opacity-50">
            {busy ? "Sending..." : "You good?"}
          </button>
        </div>
      ) : (
        <div key={ping.id} className="mb-3 rounded-xl border border-lime/20 bg-lime/[0.05] p-3">
          <div className="flex items-center gap-2 text-[10px] font-bold text-lime"><Heart size={13} /> Private check-in from your buddy</div>
          <p className="mt-1 text-sm font-semibold">{ping.prompt_text}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {replies.map((replyText) => (
              <button key={replyText} type="button" disabled={busy} onClick={() => void reply(ping.id, replyText)}
                className="rounded-full border border-white/[0.10] bg-[#0C0C0F] px-3 py-2 text-[9px] font-semibold text-zinc-200 disabled:opacity-50">
                {replyText}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold text-zinc-300">Your Buddy This Week · {mounted ? buddyName : "Loading buddy"}</p>
          <p className="mt-1 truncate text-[10px] text-zinc-500">
            {buddyHabit} · {checkedIn
              ? "Checked in" + (mounted && checkedAt ? " · " + new Date(checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "")
              : buddyMissedYesterday ? "Missed their last scheduled day"
              : "No missed commitment yesterday"}
          </p>
        </div>
        {pairing && buddyMissedYesterday && (
          <button type="button" onClick={() => void sendPing()} disabled={busy || pingSent}
            className="rounded-lg border border-lime/25 bg-lime/[0.08] px-3 py-2 text-[10px] font-bold text-lime disabled:opacity-50">
            <MessageCircle size={12} className="mr-1 inline" />{busy ? "Sending" : pingSent ? "Sent privately" : "You good?"}
          </button>
        )}
        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg border border-white/[0.10] bg-[#0C0C0F] px-2.5 py-2 text-[9px] font-semibold text-zinc-300">
            <Settings2 size={12} /> Buddy Options
          </summary>
          <div className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-white/[0.10] bg-[#141418] p-3 shadow-xl">
            <p className="text-[10px] font-bold">Pairing for this week</p>
            <button type="button" disabled={!pairing || busy} onClick={() => pairing && void chooseBuddy(pairing.buddy_id, "keep")}
              className="mt-2 block w-full rounded-lg bg-[#0C0C0F] px-3 py-2 text-left text-[10px] disabled:opacity-50">
              Keep current buddy for next week
            </button>
            <label className="mt-2 block text-[9px] text-zinc-500">Choose someone from squad
              <select value={pairing?.buddy_id ?? ""} onChange={(event) => void chooseBuddy(event.target.value, "manual")}
                className="mt-1 w-full rounded-lg border border-white/[0.10] bg-[#0C0C0F] p-2 text-xs text-zinc-100">
                <option value="">Select a buddy</option>
                {members.filter((member) => member.user_id !== userId).map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.display_name || member.username || "Squad member"} · {member.habit_title}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" disabled={!pairing || busy} onClick={() => pairing && void chooseBuddy(pairing.buddy_id, "auto_rotate")}
              className="mt-2 block w-full rounded-lg border border-white/[0.10] px-3 py-2 text-left text-[10px] disabled:opacity-50">
              Allow automatic weekly pairing
            </button>
          </div>
        </details>
      </div>
      {error && <p role="alert" className="mt-2 text-[9px] text-red-300">{error}</p>}
      {!pairing && members.length <= 1 && (
        <p className="mt-2 text-[10px] text-zinc-500">Invite one more squadmate to unlock weekly buddy pairing.</p>
      )}
      {!pairing && members.length > 1 && (
        <p className="mt-2 text-[10px] text-zinc-500">
          {members.length % 2 === 1
            ? "Your squad has an odd number of active members. No one is assigned a duplicate buddy. You can choose someone manually or invite one more person."
            : "A one-to-one buddy is not available for you this week. Choose someone else or invite another squadmate."}
        </p>
      )}
    </div>
  );
}

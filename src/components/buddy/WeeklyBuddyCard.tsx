"use client";

import { useCallback, useEffect, useState } from "react";
import { Heart, MessageCircle, Settings2 } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id: string; habit_title: string; display_name?: string | null; username?: string | null };
type Peer = { user_id: string; username: string; display_name: string | null; avatar_url: string | null };
type Pairing = { id: string; buddy_id: string; pairing_mode: "keep" | "auto_rotate" | "manual" };
type Ping = { id: string; sender_id: string; recipient_id: string; prompt_text: string; created_at: string };

const replies = [
  "All good, busy day · locking in tonight",
  "Rough day, bouncing back tomorrow",
  "Thanks for checking in",
];

export function WeeklyBuddyCard({ squadId, userId, today, weekStartDate }: {
  squadId: string; userId: string; today: string; weekStartDate: string;
}) {
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [buddy, setBuddy] = useState<Peer | null>(null);
  const [buddyHabit, setBuddyHabit] = useState("Daily habit");
  const [checkedIn, setCheckedIn] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [inbox, setInbox] = useState<Ping[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [busy, setBusy] = useState(false);
  const [pingSent, setPingSent] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const [{ data: memberRows }, { data: currentPair }, { data: pings }] = await Promise.all([
      db.from("squad_members").select("user_id,habit_title").eq("squad_id", squadId).eq("status", "active"),
      db.from("squad_buddies").select("id,buddy_id,pairing_mode").eq("squad_id", squadId).eq("user_id", userId).eq("week_start_date", weekStartDate).maybeSingle(),
      db.from("buddy_pings").select("id,sender_id,recipient_id,prompt_text,created_at").eq("recipient_id", userId).is("reply_text", null).order("created_at", { ascending: false }).limit(2),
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
    if (!selected && namedRoster.length > 1) {
      const ordered = [...namedRoster].sort((a, b) => a.user_id.localeCompare(b.user_id));
      const ownIndex = ordered.findIndex((member) => member.user_id === userId);
      const { data: history } = await db.from("squad_buddies").select("buddy_id,pairing_mode").eq("squad_id", squadId).eq("user_id", userId).order("created_at", { ascending: false }).limit(1);
      const previous = history?.[0] as { buddy_id: string; pairing_mode: Pairing["pairing_mode"] } | undefined;
      const previousStillActive = previous && namedRoster.some((member) => member.user_id === previous.buddy_id);
      const rotation = 1 + (Math.floor(Date.parse(weekStartDate + "T00:00:00Z") / 604800000) % (ordered.length - 1));
      const candidate = previousStillActive && previous.pairing_mode !== "auto_rotate"
        ? namedRoster.find((member) => member.user_id === previous.buddy_id)
        : ordered[(ownIndex + rotation) % ordered.length];
      if (candidate && candidate.user_id !== userId) {
        const { data: inserted } = await db.from("squad_buddies").upsert({
          squad_id: squadId, user_id: userId, buddy_id: candidate.user_id,
          week_start_date: weekStartDate, pairing_mode: previous?.pairing_mode ?? "keep",
        }, { onConflict: "squad_id,user_id,week_start_date" }).select("id,buddy_id,pairing_mode").single();
        selected = inserted as Pairing | null;
      }
    }
    setPairing(selected);
    const buddyId = selected?.buddy_id;
    if (buddyId) {
      const [{ data: peer }, { data: proof }] = await Promise.all([
        db.from("squad_peer_profiles").select("user_id,username,display_name,avatar_url").eq("user_id", buddyId).maybeSingle(),
        db.from("daily_proofs").select("created_at").eq("squad_id", squadId).eq("user_id", buddyId).eq("proof_date", today).maybeSingle(),
      ]);
      setBuddy(peer as Peer | null);
      setBuddyHabit(roster.find((member) => member.user_id === buddyId)?.habit_title ?? "Daily habit");
      setCheckedIn(Boolean(proof));
      setCheckedAt(proof?.created_at ?? null);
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
    if (!pairing || busy || pingSent) return;
    setBusy(true); setError("");
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) { setError("Sign in again to send a private check-in."); setBusy(false); return; }
    const { error: insertError } = await db.from("buddy_pings").insert({
      squad_id: squadId, sender_id: user.id, recipient_id: pairing.buddy_id, prompt_text: "You good?",
    });
    if (insertError) setError(insertError.message);
    else setPingSent(true);
    setBusy(false);
  }

  async function reply(pingId: string, replyText: string) {
    setBusy(true); setError("");
    const { error: updateError } = await createClient().from("buddy_pings").update({ reply_text: replyText }).eq("id", pingId);
    if (updateError) setError(updateError.message);
    else setInbox((rows) => rows.filter((row) => row.id !== pingId));
    setBusy(false);
  }

  async function chooseBuddy(buddyId: string, mode: Pairing["pairing_mode"]) {
    setBusy(true); setError("");
    const { data, error: saveError } = await createClient().from("squad_buddies").upsert({
      squad_id: squadId, user_id: userId, buddy_id: buddyId, week_start_date: weekStartDate, pairing_mode: mode,
    }, { onConflict: "squad_id,user_id,week_start_date" }).select("id,buddy_id,pairing_mode").single();
    if (saveError) setError(saveError.message);
    else { setPairing(data as Pairing); await load(); }
    setBusy(false);
  }

  const buddyName = buddy?.display_name || buddy?.username || "Your buddy";
  return (
    <div className="mt-4 border-t border-[#111315]/[0.08] pt-3 text-[#111315]">
      {inbox.map((ping) => (
        <div key={ping.id} className="mb-3 rounded-xl border border-[#D95D39]/20 bg-[#FDF3EF] p-3">
          <div className="flex items-center gap-2 text-[10px] font-bold text-[#A84123]"><Heart size={13} /> Private check-in from your buddy</div>
          <p className="mt-1 text-sm font-semibold">{ping.prompt_text}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {replies.map((replyText) => <button key={replyText} type="button" disabled={busy} onClick={() => void reply(ping.id, replyText)} className="rounded-full border border-[#D95D39]/20 bg-white px-3 py-2 text-[9px] font-semibold text-[#A84123] disabled:opacity-50">{replyText}</button>)}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold text-[#525866]">Your Buddy This Week · {mounted ? buddyName : "Loading buddy"}</p>
          <p className="mt-1 truncate text-[10px] text-[#7E8591]">{buddyHabit} · {checkedIn ? "Checked in" + (mounted && checkedAt ? " · " + new Date(checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "") : "Quiet today"}</p>
        </div>
        {pairing && !checkedIn && <button type="button" onClick={() => void sendPing()} disabled={busy || pingSent} className="rounded-lg border border-[#D95D39]/25 bg-[#FDF3EF] px-3 py-2 text-[10px] font-bold text-[#A84123] disabled:opacity-50"><MessageCircle size={12} className="mr-1 inline" />{busy ? "Sending" : pingSent ? "Sent privately" : "You good?"}</button>}
        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg border border-[#111315]/10 bg-white px-2.5 py-2 text-[9px] font-semibold text-[#525866]"><Settings2 size={12} /> Buddy Options</summary>
          <div className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-[#111315]/10 bg-white p-3 shadow-xl">
            <p className="text-[10px] font-bold">Pairing for this week</p>
            <button type="button" onClick={() => pairing && void chooseBuddy(pairing.buddy_id, "keep")} className="mt-2 block w-full rounded-lg bg-[#F3F2EE] px-3 py-2 text-left text-[10px]">Keep current buddy</button>
            <label className="mt-2 block text-[9px] text-[#7E8591]">Choose someone from squad
              <select value={pairing?.buddy_id ?? ""} onChange={(event) => void chooseBuddy(event.target.value, "manual")} className="mt-1 w-full rounded-lg border border-[#111315]/10 bg-white p-2 text-xs text-[#111315]">
                {members.filter((member) => member.user_id !== userId).map((member) => <option key={member.user_id} value={member.user_id}>{member.display_name || member.username || "Squad member"} · {member.habit_title}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => pairing && void chooseBuddy(pairing.buddy_id, "auto_rotate")} className="mt-2 block w-full rounded-lg border border-[#D95D39]/20 px-3 py-2 text-left text-[10px]">Allow automatic weekly pairing</button>
          </div>
        </details>
      </div>
      {error && <p role="alert" className="mt-2 text-[9px] text-red-700">{error}</p>}
      {!pairing && members.length <= 1 && <p className="mt-2 text-[10px] text-[#7E8591]">Invite one more squadmate to unlock weekly buddy pairing.</p>}
    </div>
  );
}

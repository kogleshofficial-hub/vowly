import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { ArrowUpRight, Flame, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { InviteConversionCard } from "@/components/squad/InviteConversionCard";
import { SquadPactCard } from "@/components/squad/SquadPactCard";
import { SupportiveNoteButtons } from "@/components/squad/SupportiveNoteButtons";
import { WeeklySquadRecap } from "@/components/squad/WeeklySquadRecap";
import { WeeklyWrappedModal } from "@/components/share/WeeklyWrappedModal";
import { updateSquadMissionTagAction } from "@/app/actions";

import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  OpenSquadsLobby,
  type OpenSquadEntry,
  SquadDiscoveryControls,
} from "@/components/squad-growth";

type Peer = {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

type Member = {
  user_id: string;
  habit_title: string;
  role: string;
  agreed_to_pact: boolean;
  agreed_at: string | null;
  missed_yesterday: boolean;
  comeback_count: number;
  joined_at: string;
};

function localDateKey(value: Date, timeZone: string): string {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  }
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return part("year") + "-" + part("month") + "-" + part("day");
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export default async function SquadsPage() {
  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");

  const [{ data: membership }, { data: openRows, error: openError }] = await Promise.all([
    db.from("squad_members")
      .select("squad_id,habit_title,daily_deadline_hour,role")
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle(),
    db.rpc("list_open_squads"),
  ]);

  let squadContent: ReactNode = null;
  if (membership) {
    const { error: missedRefreshError } = await db.rpc("refresh_squad_missed_yesterday", { p_squad_id: membership.squad_id });
    if (missedRefreshError) console.warn("VOWLY comeback state could not refresh.", missedRefreshError);

    const [{ data: squad }, { data: memberRows }, { data: preferences }] = await Promise.all([
      db.from("squads").select("*").eq("id", membership.squad_id).maybeSingle(),
      db.from("squad_members")
        .select("user_id,habit_title,role,agreed_to_pact,agreed_at,missed_yesterday,comeback_count,joined_at,reminder_time,reminders_enabled")
        .eq("squad_id", membership.squad_id)
        .eq("status", "active"),
      db.from("profile_preferences").select("timezone").eq("user_id", user.id).maybeSingle(),
    ]);

    if (squad) {
      const members = (memberRows ?? []) as Member[];
      const memberIds = members.map((member) => member.user_id);
      const timezone = preferences?.timezone || "UTC";
      const todayKey = localDateKey(new Date(), timezone);
      const weekStartKey = addDaysToDateKey(todayKey, -6);
      const [peerResult, proofResult] = await Promise.all([
        db.from("squad_peer_profiles")
          .select("user_id,username,display_name,avatar_url,rank_tier")
          .in("user_id", memberIds),
        db.from("daily_proofs")
          .select("id,user_id,proof_date,is_comeback,created_at,habit_title")
          .eq("squad_id", squad.id)
          .gte("proof_date", weekStartKey)
          .lte("proof_date", todayKey),
      ]);
      const profileMap = new Map(((peerResult.data ?? []) as Peer[]).map((peer) => [peer.user_id, peer]));
      const weeklyProofRows = proofResult.data ?? [];
      const recapDays = Array.from({ length: 7 }, (_, index) => {
        const date = addDaysToDateKey(weekStartKey, index);
        const day = new Date(date + "T12:00:00.000Z");
        return { date, label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(day) };
      });
      const expectedVows = members.reduce((sum, member) => {
        const joinedKey = localDateKey(new Date(member.joined_at), timezone);
        const elapsed = Math.floor((Date.parse(todayKey + "T00:00:00Z") - Date.parse(joinedKey + "T00:00:00Z")) / 86400000) + 1;
        return sum + Math.max(1, Math.min(7, elapsed));
      }, 0);
      const comebackCount = weeklyProofRows.filter((proof) => proof.is_comeback).length;
      const currentMember = members.find((member) => member.user_id === user.id);
      const { data: reactionRows } = weeklyProofRows.length > 0
        ? await db.from("proof_reactions").select("proof_id,reaction_type").in("proof_id", weeklyProofRows.map((proof) => proof.id))
        : { data: [] as { proof_id: string; reaction_type: string }[] };
      const verified = new Set(weeklyProofRows.filter((proof) => proof.proof_date === todayKey).map((proof) => proof.user_id));
      const canManageDiscovery = membership.role === "owner";

      squadContent = (
        <>
          <header className="mt-7">
            <p className="text-[10px] font-bold tracking-[.18em] text-lime">YOUR PEOPLE</p>
            <h1 className="mt-2 text-3xl font-black">{squad.name}</h1>
            <p className="mt-2 text-sm text-zinc-500">{members.length} of 4 members · {squad.duration_days}-day squad · {squad.mission_tag || "Consistency"}</p>
          </header>

          <section className="surface-card mt-6 rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold tracking-wider text-amber">SHARED STREAK</p>
                <p className="mt-1 text-3xl font-black">{squad.squad_streak} days</p>
              </div>
              <div className="text-right">
                <Flame className="ml-auto text-amber" size={20} />
                <p className="mt-1 font-mono text-xl font-bold text-amber">{Number(squad.multiplier).toFixed(1)}x</p>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {members.map((member) => {
                const profile = profileMap.get(member.user_id);
                const checkedIn = verified.has(member.user_id);
                return (
                  <div key={member.user_id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] p-3">
                    <UserAvatar
                      name={profile?.display_name || profile?.username}
                      username={profile?.username}
                      avatarUrl={profile?.avatar_url}
                      size={36}
                      currentUser={member.user_id === user.id}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">
                        {(profile?.display_name || profile?.username || "Squad member") + (member.user_id === user.id ? " · You" : "")}
                      </p>
                      <p className="mt-1 truncate text-[10px] text-zinc-500">{member.habit_title}</p>
                      {member.agreed_to_pact && <span className="mt-1 inline-flex items-center rounded-full bg-[#E9F4E8] px-2 py-0.5 text-[8px] font-bold text-[#277448]">✓ Committed</span>}
                    </div>
                    <div className="text-right">
                      <span className={checkedIn ? "text-[9px] font-bold text-lime" : "text-[9px] font-bold text-amber"}>
                        {checkedIn ? "CHECKED IN" : "PENDING"}
                      </span>
                      {!checkedIn && member.user_id !== user.id && (
                        <div className="mt-2">
                          <SupportiveNoteButtons squadId={squad.id} recipientId={member.user_id} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {!currentMember?.agreed_to_pact && (
            <div className="mt-4">
              <SquadPactCard
                squadId={squad.id}
                squadName={squad.name}
                durationDays={squad.charter_duration_days || squad.duration_days}
                weeklyTarget={squad.charter_weekly_target || 6}
                promise={squad.charter_promise || "One person's bad day never erases everyone else's streak. We focus on bounce-back speed."}
                members={members.map((member) => ({
                  userId: member.user_id,
                  name: profileMap.get(member.user_id)?.display_name || profileMap.get(member.user_id)?.username || "Squad member",
                  habit: member.habit_title,
                  agreed: member.agreed_to_pact,
                }))}
                currentUserSigned={Boolean(currentMember?.agreed_to_pact)}
              />
            </div>
          )}
          <div className="mt-4 rounded-xl border border-[#D95D39]/15 bg-[#FAF9F6] px-3 py-2.5 text-[10px] font-semibold text-[#A84123]">
            Resilience Rule · Teammate off-days never reset your personal streak.
          </div>
          <WeeklySquadRecap
            squadName={squad.name}
            days={recapDays}
            members={members.map((member) => ({
              userId: member.user_id,
              name: profileMap.get(member.user_id)?.display_name || profileMap.get(member.user_id)?.username || "Squad member",
            }))}
            proofs={weeklyProofRows.map((proof) => ({
              userId: proof.user_id,
              proofDate: proof.proof_date,
              isComeback: proof.is_comeback,
            }))}
            expectedVows={expectedVows}
            comebackCount={comebackCount}
          />
          <section className="surface-card mt-4 rounded-2xl p-5">
            <div className="flex items-center gap-2 text-lime">
              <Users size={16} />
              <p className="text-[10px] font-bold tracking-[.17em]">SQUAD COMMAND</p>
            </div>
            <p className="mt-2 text-center font-mono text-3xl font-black tracking-[.28em] text-lime">{squad.invite_code}</p>
            <InviteConversionCard
              code={squad.invite_code}
              squadName={squad.name}
              inviteOpens={squad.invite_link_opens || 0}
              inviteConversions={squad.invite_conversions || 0}
              showMetrics={canManageDiscovery}
            />
            <WeeklyWrappedModal
              squadName={squad.name}
              missionTag={squad.mission_tag || "Consistency"}
              members={members.map((member) => ({
                userId: member.user_id,
                name: profileMap.get(member.user_id)?.display_name || profileMap.get(member.user_id)?.username || "Squad member",
              }))}
              proofs={weeklyProofRows.map((proof) => {
                const reactions = (reactionRows ?? []).filter((reaction) => reaction.proof_id === proof.id);
                return {
                  userId: proof.user_id,
                  proofDate: proof.proof_date,
                  respectCount: reactions.filter((reaction) => reaction.reaction_type === "respect").length,
                  fireCount: reactions.filter((reaction) => reaction.reaction_type === "fire").length,
                  lightningCount: reactions.filter((reaction) => reaction.reaction_type === "lightning").length,
                };
              })}
            />
            {canManageDiscovery && (
              <form action={updateSquadMissionTagAction} className="mt-4 flex flex-wrap items-center gap-2">
                <input type="hidden" name="squadId" value={squad.id} />
                <select name="missionTag" defaultValue={squad.mission_tag || "Consistency"} className="min-h-10 flex-1 rounded-xl border border-zinc-700 bg-black/20 px-3 text-xs text-zinc-200">
                  <option>Exam Grind</option><option>5AM Club</option><option>75-Day Focus</option><option>Fitness</option><option>Builder Sprint</option><option>Consistency</option>
                </select>
                <button type="submit" className="min-h-10 rounded-xl border border-[#D95D39]/30 bg-[#D95D39]/10 px-3 text-xs font-bold text-[#F08A6B]">Save mission</button>
              </form>
            )}
            {canManageDiscovery && (
              <SquadDiscoveryControls
                squadId={squad.id}
                initiallyPublic={Boolean(squad.is_public)}
                initialCategory={squad.category || "Builders"}
              />
            )}
          </section>
          <Link href="/dashboard" className="mt-4 flex items-center justify-between rounded-xl border border-zinc-800 px-4 py-3 text-xs font-semibold text-zinc-300">
            Open squad feed <ArrowUpRight size={15} />
          </Link>
        </>
      );
    }
  }

  const openSquads = (openRows ?? []) as OpenSquadEntry[];

  return (
    <div className="w-full">
      {!membership && (
        <>
          <p className="text-[10px] font-bold tracking-[.18em] text-lime">YOUR PEOPLE</p>
          <h1 className="mt-2 text-3xl font-black">My squads</h1>
          <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#111114] p-6 text-center">
            <Users size={26} className="mx-auto text-zinc-500" />
            <h2 className="mt-4 text-base font-bold">Start with a small squad</h2>
            <p className="mt-2 text-xs leading-5 text-zinc-500">Create a squad, accept a friend&apos;s challenge, or join an open team. Squads support up to four active members.</p>
            <Link href="/dashboard" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-lime px-5 py-3 text-xs font-bold text-ink">
              Set up your squad <ArrowUpRight size={14} />
            </Link>
          </div>
        </>
      )}
      {squadContent}
      {openError ? (
        <section className="mt-7 rounded-2xl border border-zinc-800 p-5">
          <p className="text-sm font-semibold">Open Squads are temporarily unavailable</p>
          <p className="mt-1 text-xs text-zinc-500">Your current squad and invite links are unaffected.</p>
        </section>
      ) : (
        <OpenSquadsLobby squads={openSquads} canJoin={!membership} />
      )}
    </div>
  );
}

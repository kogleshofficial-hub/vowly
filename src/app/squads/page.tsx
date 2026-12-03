import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { ArrowUpRight, Flame, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { InviteButtons } from "@/components/squad-tools";
import { WeeklyWrappedModal } from "@/components/share/WeeklyWrappedModal";
import { updateSquadMissionTagAction } from "@/app/actions";
import { LastCallCardModal } from "@/components/squad/LastCallCardModal";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  NudgeButton,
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
};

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
    const [{ data: squad }, { data: memberRows }] = await Promise.all([
      db.from("squads").select("*").eq("id", membership.squad_id).maybeSingle(),
      db.from("squad_members")
        .select("user_id,habit_title,role")
        .eq("squad_id", membership.squad_id)
        .eq("status", "active"),
    ]);

    if (squad) {
      const members = (memberRows ?? []) as Member[];
      const memberIds = members.map((member) => member.user_id);
      const todayKey = new Date().toISOString().slice(0, 10);
      const weekStartDate = new Date();
      weekStartDate.setUTCHours(0, 0, 0, 0);
      weekStartDate.setUTCDate(weekStartDate.getUTCDate() - 6);
      const weekStartKey = weekStartDate.toISOString().slice(0, 10);
      const [peerResult, proofResult] = await Promise.all([
        db.from("squad_peer_profiles")
          .select("user_id,username,display_name,avatar_url,rank_tier")
          .in("user_id", memberIds),
        db.from("daily_proofs")
          .select("id,user_id,proof_date")
          .eq("squad_id", squad.id)
          .gte("proof_date", weekStartKey)
          .lte("proof_date", todayKey),
      ]);
      const profileMap = new Map(((peerResult.data ?? []) as Peer[]).map((peer) => [peer.user_id, peer]));
      const weeklyProofRows = proofResult.data ?? [];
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
                    </div>
                    <div className="text-right">
                      <span className={checkedIn ? "text-[9px] font-bold text-lime" : "text-[9px] font-bold text-amber"}>
                        {checkedIn ? "CHECKED IN" : "PENDING"}
                      </span>
                      {!checkedIn && member.user_id !== user.id && (
                        <div className="mt-2 flex items-center justify-end gap-2">
                          <NudgeButton recipientId={member.user_id} />
                          <LastCallCardModal
                            squadName={squad.name}
                            squadCode={squad.invite_code}
                            streak={squad.squad_streak}
                            targetUsername={profile?.username || "teammate"}
                            targetName={profile?.display_name || profile?.username || "Squad member"}
                            members={members.map((item) => {
                              const peer = profileMap.get(item.user_id);
                              return {
                                username: peer?.username || "member",
                                displayName: peer?.display_name || peer?.username || "Squad member",
                                checkedIn: verified.has(item.user_id),
                              };
                            })}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="surface-card mt-4 rounded-2xl p-5">
            <div className="flex items-center gap-2 text-lime">
              <Users size={16} />
              <p className="text-[10px] font-bold tracking-[.17em]">SQUAD COMMAND</p>
            </div>
            <p className="mt-2 text-center font-mono text-3xl font-black tracking-[.28em] text-lime">{squad.invite_code}</p>
            <InviteButtons code={squad.invite_code} squadName={squad.name} />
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

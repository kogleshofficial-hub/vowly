import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { VowlyStoreProvider } from "@/context/VowlyStoreContext";
import { DEFAULT_PREFERENCES } from "@/data/seedData";
import { createClient } from "@/lib/supabase/server";
import type {
  LeaderboardEntry,
  VowlyPreferences,
  VowlySquad,
  VowlySquadMember,
} from "@/types/vowly";

interface Props {
  children: ReactNode;
}

export async function AuthenticatedApp({ children }: Props) {
  const db = await createClient();
  if (!db) redirect("/auth");

  const {
    data: { user },
  } = await db.auth.getUser();

  if (!user) redirect("/auth");

  const [profileResult, preferencesResult, membershipResult, leaderboardResult] =
    await Promise.all([
      db.from("profiles").select("*").eq("id", user.id).single(),
      db.from("profile_preferences").select("*").eq("user_id", user.id).maybeSingle(),
      db
        .from("squad_members")
        .select("squad_id,daily_deadline_hour")
        .eq("user_id", user.id)
        .eq("status", "active")
        .maybeSingle(),
      db.rpc("get_global_leaderboard"),
    ]);

  if (!profileResult.data) redirect("/auth");

  const profile = profileResult.data;
  const preferences = {
    ...DEFAULT_PREFERENCES,
    ...(preferencesResult.data ?? {}),
  } as VowlyPreferences;

  let squad: VowlySquad | null = null;

  if (membershipResult.data?.squad_id) {
    const [squadResult, membersResult] = await Promise.all([
      db
        .from("squads")
        .select("id,name,invite_code,squad_streak,multiplier")
        .eq("id", membershipResult.data.squad_id)
        .maybeSingle(),
      db
        .from("squad_members")
        .select("user_id,habit_title,role")
        .eq("squad_id", membershipResult.data.squad_id)
        .eq("status", "active"),
    ]);

    if (squadResult.data) {
      const memberRows = membersResult.data ?? [];
      const memberIds = memberRows.map((member) => member.user_id);
      const [peerResult, proofResult] = await Promise.all([
        db
          .from("squad_peer_profiles")
          .select("user_id,username,avatar_url,display_name")
          .in("user_id", memberIds),
        db
          .from("daily_proofs")
          .select("user_id")
          .eq("squad_id", membershipResult.data.squad_id)
          .eq("proof_date", new Date().toISOString().slice(0, 10)),
      ]);

      const peers = new Map(
        (peerResult.data ?? []).map((peer) => [peer.user_id, peer]),
      );
      const verified = new Set(
        (proofResult.data ?? []).map((proof) => proof.user_id),
      );

      const members: VowlySquadMember[] = memberRows.map((member) => {
        const peer = peers.get(member.user_id);
        return {
          userId: member.user_id,
          username: peer?.username ?? (member.user_id === user.id ? profile.username : "Squad member"),
          displayName: peer?.display_name || (member.user_id === user.id ? preferences.display_name || profile.username : peer?.username ?? "Squad member"),
          avatarUrl: peer?.avatar_url ?? null,
          habitTitle: member.habit_title,
          verifiedToday: verified.has(member.user_id),
          role: member.role === "owner" ? "owner" : "member",
        };
      });

      squad = {
        id: squadResult.data.id,
        name: squadResult.data.name,
        inviteCode: squadResult.data.invite_code,
        streak: squadResult.data.squad_streak,
        multiplier: Number(squadResult.data.multiplier),
        deadlineHour:
          preferences.daily_deadline_hour ??
          membershipResult.data.daily_deadline_hour,
        completedToday: verified.has(user.id),
        members,
      };
    }
  }

  const leaderboard = (leaderboardResult.data ?? []) as LeaderboardEntry[];
  const topUsers = leaderboard
    .filter((entry) => !entry.is_current_user)
    .slice(0, 3)
    .map((entry) => ({
      username: entry.username,
      currentStreak: entry.current_streak,
      xp: entry.xp_points,
    }));

  return (
    <VowlyStoreProvider
      userId={user.id}
      initialProfile={{
        displayName: preferences.display_name || profile.username,
        username: profile.username,
        bio: preferences.bio || "",
        avatarUrl: profile.avatar_url,
        primaryHabit: preferences.primary_habit || "",
        isPublic: preferences.profile_visibility,
        blurProofs: preferences.auto_blur_squad_proofs,
        deadlineHour: preferences.daily_deadline_hour,
        avatarAccent: preferences.avatar_accent,
        showDeadlineCountdown: preferences.show_deadline_countdown,
        remindersEnabled: preferences.reminders_enabled,
      }}
    >
      <AppShell
        user={{
          username: profile.username,
          displayName: preferences.display_name || profile.username,
          xp: profile.xp_points,
          currentStreak: profile.current_streak,
          avatarUrl: profile.avatar_url,
          accent: preferences.avatar_accent,
        }}
        preferences={preferences}
        squad={squad}
        topUsers={topUsers}
      >
        {children}
      </AppShell>
    </VowlyStoreProvider>
  );
}

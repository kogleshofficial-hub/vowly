import type { ReactNode } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { VowlyStoreProvider } from "@/context/VowlyStoreContext";
import { DEFAULT_PREFERENCES } from "@/data/seedData";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_DEMO_PROFILE,
  DEMO_SESSION_COOKIE,
  DEMO_USER_ID,
} from "@/lib/demoSession";
import type {
  LeaderboardEntry,
  VowlyPreferences,
  VowlyProfile,
  VowlySquad,
  VowlySquadMember,
} from "@/types/vowly";
import type { HonestHistoryDay } from "@/components/analytics/HonestHistoryPanel";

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

interface Props {
  children: ReactNode;
}

function InstantDemoWorkspace({ children }: Props) {
  return (
    <VowlyStoreProvider
      userId={DEMO_USER_ID}
      initialProfile={DEFAULT_DEMO_PROFILE}
      demoMode
    >
      <div className="min-h-screen bg-[#09090B] text-zinc-50">
        <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#09090B]/90 px-4 backdrop-blur-xl">
          <Link href="/dashboard" className="text-sm font-black tracking-[.2em]">
            VOWLY<span className="text-lime">.</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-amber/20 bg-amber/[0.07] px-2.5 py-1 text-[9px] font-bold tracking-wider text-amber">
              INSTANT DEMO
            </span>
            <Link href="/auth" className="text-xs font-bold text-lime">
              Sign in
            </Link>
          </div>
        </header>
        <div className="mx-auto min-h-screen w-full max-w-3xl px-4 pb-10 pt-20 sm:px-6">
          {children}
        </div>
      </div>
    </VowlyStoreProvider>
  );
}

export async function AuthenticatedApp({ children }: Props) {
  const cookieStore = await cookies();
  if (cookieStore.get(DEMO_SESSION_COOKIE)?.value === "1") {
    return <InstantDemoWorkspace>{children}</InstantDemoWorkspace>;
  }

  const db = await createClient().catch((error) => {
    console.warn("VOWLY Supabase client could not be initialized.", error);
    return null;
  });
  if (!db) return <InstantDemoWorkspace>{children}</InstantDemoWorkspace>;

  let user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null = null;
  try {
    const authResult = await db.auth.getUser();
    user = authResult.data.user;
  } catch (error) {
    console.warn("VOWLY could not read the current auth session.", error);
  }

  if (!user?.id) return <InstantDemoWorkspace>{children}</InstantDemoWorkspace>;

  let profileRow: VowlyProfile | null = null;
  let preferenceRow: VowlyPreferences | null = null;
  type MembershipSummary = {
    id: string;
    squad_id: string;
    daily_deadline_hour: number | null;
    joined_at: string;
    scheduled_days: string[];
    scheduled_days_effective_on: string;
    is_paused: boolean;
    paused_at: string | null;
    pause_resume_date: string | null;
    total_vows_completed: number;
    best_streak_ever: number;
  };
  let membershipRow: MembershipSummary | null = null;
  let leaderboardRows: LeaderboardEntry[] = [];
  let consistencyDays: HonestHistoryDay[] = [];
  let followThroughRate = 0;
  let totalVowsCompleted = 0;
  let bestStreakEver = 0;
  let todayKey = localDateKey(new Date(), "UTC");

  try {
    const preferencesResult = await db.from("profile_preferences").select("*").eq("user_id", user.id).maybeSingle();
    preferenceRow = preferencesResult.data as VowlyPreferences | null;
    const timezone = preferenceRow?.timezone || "UTC";
    todayKey = localDateKey(new Date(), timezone);
    const historyStartKey = addDaysToDateKey(todayKey, -89);

    const [profileResult, membershipResult, leaderboardResult, proofCountResult] =
      await Promise.all([
        db.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        db
          .from("squad_members")
          .select("id,squad_id,daily_deadline_hour,joined_at,scheduled_days,scheduled_days_effective_on,is_paused,paused_at,pause_resume_date,total_vows_completed,best_streak_ever")
          .eq("user_id", user.id)
          .eq("status", "active")
          .order("joined_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        db.rpc("get_global_leaderboard"),
        db.from("daily_proofs").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      ]);

    profileRow = profileResult.data as VowlyProfile | null;
    membershipRow = membershipResult.data as MembershipSummary | null;
    leaderboardRows = (leaderboardResult.data ?? []) as LeaderboardEntry[];
    totalVowsCompleted = membershipRow?.total_vows_completed ?? proofCountResult.count ?? 0;
    bestStreakEver = Math.max(
      membershipRow?.best_streak_ever ?? 0,
      profileRow?.longest_streak ?? 0,
    );

    if (membershipRow) {
      const [logResult, scheduleResult] = await Promise.all([
        db.from("daily_commitment_logs")
          .select("log_date,log_status")
          .eq("user_id", user.id)
          .eq("squad_id", membershipRow.squad_id)
          .gte("log_date", historyStartKey)
          .lte("log_date", todayKey),
        db.from("squad_member_schedule_history")
          .select("effective_from,scheduled_days")
          .eq("squad_member_id", membershipRow.id)
          .lte("effective_from", todayKey)
          .order("effective_from", { ascending: true }),
      ]);
      const logsByDate = new Map(
        ((logResult.data ?? []) as { log_date: string; log_status: string }[])
          .map((row) => [row.log_date, row.log_status]),
      );
      const scheduleHistory = (scheduleResult.data ?? []) as { effective_from: string; scheduled_days: string[] }[];
      const defaultDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const joinedDate = localDateKey(new Date(membershipRow.joined_at), timezone);
      const pauseStartDate = membershipRow.paused_at
        ? localDateKey(new Date(membershipRow.paused_at), timezone)
        : null;

      consistencyDays = Array.from({ length: 90 }, (_, index): HonestHistoryDay => {
        const key = addDaysToDateKey(historyStartKey, index);
        if (key < joinedDate) return { date: key, status: "not_started" };

        const logStatus = logsByDate.get(key);
        if (logStatus === "completed") return { date: key, status: "completed" };
        if (logStatus === "absence_checkin") return { date: key, status: "absence_checkin" };
        if (logStatus === "paused") return { date: key, status: "paused" };
        if (logStatus === "missed") return { date: key, status: "missed" };

        if (
          membershipRow?.is_paused &&
          pauseStartDate &&
          key >= pauseStartDate &&
          (!membershipRow.pause_resume_date || key < membershipRow.pause_resume_date)
        ) {
          return { date: key, status: "paused" };
        }

        let activeDays = key >= membershipRow!.scheduled_days_effective_on
          ? membershipRow!.scheduled_days ?? defaultDays
          : defaultDays;
        for (const schedule of scheduleHistory) {
          if (schedule.effective_from <= key) activeDays = schedule.scheduled_days;
        }
        const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
          new Date(key + "T12:00:00.000Z").getUTCDay()
        ];
        if (!activeDays.includes(weekday)) return { date: key, status: "scheduled_rest" };
        return { date: key, status: key < todayKey ? "missed" : "pending" };
      });
    }

    const trackedDays = consistencyDays.slice(-30).filter((day) =>
      ["completed", "absence_checkin", "missed", "pending"].includes(day.status),
    );
    const completedDays = trackedDays.filter((day) => day.status === "completed").length;
    followThroughRate = trackedDays.length > 0
      ? Math.round((completedDays / trackedDays.length) * 100)
      : 0;
  } catch (error) {
    console.warn("VOWLY workspace data could not be loaded. Using the local account profile.", error);
  }

  const metadata = user.user_metadata ?? {};
  const metadataUsername = typeof metadata.username === "string" ? metadata.username : "";
  const emailUsername = user.email?.split("@")[0] ?? "";
  const fallbackUsername = (metadataUsername || emailUsername || "member")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 24) || "member";

  const profile = profileRow ?? {
    id: user.id,
    username: fallbackUsername,
    avatar_url: typeof metadata.avatar_url === "string" ? metadata.avatar_url : null,
    xp_points: 0,
    current_streak: 0,
    longest_streak: 0,
    rank_tier: "Initiate",
  };

  const preferences = {
    ...DEFAULT_PREFERENCES,
    ...(preferenceRow ?? {}),
    display_name: preferenceRow?.display_name || profile.username,
  } as VowlyPreferences;

  let squad: VowlySquad | null = null;

  if (membershipRow?.squad_id) {
    try {
      const [squadResult, membersResult] = await Promise.all([
        db
          .from("squads")
          .select("id,name,invite_code,squad_streak,multiplier")
          .eq("id", membershipRow.squad_id)
          .maybeSingle(),
        db
          .from("squad_members")
          .select("user_id,habit_title,role")
          .eq("squad_id", membershipRow.squad_id)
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
            .eq("squad_id", membershipRow.squad_id)
            .eq("proof_date", todayKey),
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
          deadlineHour: preferences.daily_deadline_hour ?? membershipRow.daily_deadline_hour ?? 23,
          completedToday: verified.has(user.id),
          members,
        };
      }
    } catch (error) {
      console.warn("VOWLY squad details could not be loaded.", error);
    }
  }

  const topUsers = leaderboardRows
    .filter((entry) => !entry.is_current_user)
    .slice(0, 3)
    .map((entry) => ({
      username: entry.username,
      currentStreak: entry.current_streak,
      xp: entry.xp_points,
    }));

  const initialProfile = {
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
  };

  return (
    <VowlyStoreProvider userId={user.id} initialProfile={initialProfile}>
      <AppShell
        user={{
          username: profile.username,
          displayName: preferences.display_name || profile.username,
          xp: profile.xp_points,
          currentStreak: profile.current_streak,
          avatarUrl: profile.avatar_url,
          accent: preferences.avatar_accent,
          graceShields: profile.grace_shields ?? 0,
          daysTowardShield: profile.consecutive_days_toward_shield ?? 0,
        }}
        preferences={preferences}
        squad={squad}
        topUsers={topUsers}
        consistencyDays={consistencyDays}
        followThroughRate={followThroughRate}
        totalVowsCompleted={totalVowsCompleted}
        bestStreakEver={bestStreakEver}
      >
        {children}
      </AppShell>
    </VowlyStoreProvider>
  );
}

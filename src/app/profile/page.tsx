import { redirect } from "next/navigation";
import Image from "next/image";
import { Flame, ShieldCheck, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_PREFERENCES } from "@/data/seedData";
import type { VowlyPreferences } from "@/types/vowly";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { HonestHistoryPanel, type HonestHistoryDay } from "@/components/analytics/HonestHistoryPanel";

type ProofRow = {
  id: string;
  image_url: string;
  proof_date: string;
  xp_earned: number;
  squad_id: string;
};

function dateKey(date: Date, timeZone: string): string {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
  }
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return part("year") + "-" + part("month") + "-" + part("day");
}

function addDaysToDateKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function getRankProgress(xp: number): { next: number; label: string; progress: number } {
  const bands = [
    { next: 700, label: "Ironclad" },
    { next: 1400, label: "Relentless" },
    { next: 2100, label: "Mythic" },
    { next: 3000, label: "Next milestone" },
  ];
  const current = bands.find((band) => xp < band.next) ?? bands[bands.length - 1];
  const previous = current.next === 700 ? 0 : current.next === 1400 ? 700 : current.next === 2100 ? 1400 : 2100;
  return {
    next: current.next,
    label: current.label,
    progress: Math.min(100, Math.max(0, ((xp - previous) / (current.next - previous)) * 100)),
  };
}

export default async function ProfilePage() {
  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");

  const [profileResult, preferencesResult, countResult, proofResult, milestoneResult, membershipResult] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).single(),
    db.from("profile_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    db.from("daily_proofs").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    db.from("daily_proofs").select("id,image_url,proof_date,xp_earned,squad_id").eq("user_id", user.id).order("proof_date", { ascending: false }).limit(90),
    db.from("user_milestones").select("milestone_key,unlocked_at").eq("user_id", user.id).order("unlocked_at", { ascending: true }),
    db.rpc("get_my_squad_commitment_settings"),
  ]);

  if (!profileResult.data) redirect("/auth");
  const profile = profileResult.data;
  const preferences = {
    ...DEFAULT_PREFERENCES,
    ...(preferencesResult.data ?? {}),
  } as VowlyPreferences;
  const proofs = (proofResult.data ?? []) as ProofRow[];
  const timeZone = preferences.timezone || "UTC";
  const todayKey = dateKey(new Date(), timeZone);
  const firstDayKey = addDaysToDateKey(todayKey, -89);
  const membership = ((membershipResult.data ?? []) as {
    id: string;
    squad_id: string;
    scheduled_days: string[] | null;
    scheduled_days_effective_on: string;
    is_paused: boolean;
    paused_at: string | null;
    pause_resume_date: string | null;
    total_vows_completed: number;
    best_streak_ever: number;
    joined_at: string;
  }[])[0] ?? null;
  let commitmentLogs: { log_date: string; log_status: string }[] = [];
  let scheduleHistory: { effective_from: string; scheduled_days: string[] }[] = [];
  if (membership) {
    const [logResult, scheduleResult] = await Promise.all([
      db.from("daily_commitment_logs")
        .select("log_date,log_status")
        .eq("user_id", user.id)
        .eq("squad_id", membership.squad_id)
        .gte("log_date", firstDayKey)
        .lte("log_date", todayKey),
      db.from("squad_member_schedule_history")
        .select("effective_from,scheduled_days")
        .eq("squad_member_id", membership.id)
        .order("effective_from", { ascending: true }),
    ]);
    commitmentLogs = (logResult.data ?? []) as { log_date: string; log_status: string }[];
    scheduleHistory = (scheduleResult.data ?? []) as { effective_from: string; scheduled_days: string[] }[];
  }
  const proofDates = new Set(proofs.filter((proof) => membership && proof.squad_id === membership.squad_id).map((proof) => proof.proof_date));
  const logsByDate = new Map(commitmentLogs.map((log) => [log.log_date, log.log_status]));
  const defaultDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const joinedDate = membership ? dateKey(new Date(membership.joined_at), timeZone) : null;
  const pauseStartDate = membership?.paused_at ? dateKey(new Date(membership.paused_at), timeZone) : null;
  const days: HonestHistoryDay[] = Array.from({ length: 90 }, (_, index) => {
    const key = addDaysToDateKey(firstDayKey, index);
    if (proofDates.has(key) || logsByDate.get(key) === "completed") return { date: key, status: "completed" };
    if (!membership || (joinedDate && key < joinedDate)) return { date: key, status: "not_started" };

    const logStatus = logsByDate.get(key);
    if (logStatus === "absence_checkin") return { date: key, status: "absence_checkin" };
    if (logStatus === "paused") return { date: key, status: "paused" };
    if (logStatus === "missed") return { date: key, status: "missed" };

    if (
      membership.is_paused &&
      pauseStartDate &&
      key >= pauseStartDate &&
      (!membership.pause_resume_date || key < membership.pause_resume_date)
    ) {
      return { date: key, status: "paused" };
    }

    let activeDays = key >= membership.scheduled_days_effective_on
      ? ((membership.scheduled_days as string[] | null) ?? defaultDays)
      : defaultDays;
    for (const row of scheduleHistory) {
      if (row.effective_from <= key) activeDays = row.scheduled_days;
    }
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
      new Date(key + "T12:00:00.000Z").getUTCDay()
    ];
    if (!activeDays.includes(weekday)) return { date: key, status: "scheduled_rest" };
    return { date: key, status: key < todayKey ? "missed" : "pending" };
  });
  const totalVowsCompleted = membership?.total_vows_completed ?? countResult.count ?? 0;
  const bestStreakEver = Math.max(membership?.best_streak_ever ?? 0, profile.longest_streak ?? 0);
  const signedProofs = await Promise.all(
    proofs.slice(0, 18).map(async (proof) => {
      const { data } = await db.storage.from("proof-images").createSignedUrl(proof.image_url, 120);
      return { ...proof, signedUrl: data?.signedUrl ?? null };
    }),
  );
  const rankProgress = getRankProgress(profile.xp_points);
  const displayName = preferences.display_name || profile.username;

  return (
    <div className="w-full space-y-6">
      <section className="surface-card overflow-hidden rounded-[26px]">
        <div className="relative h-32 overflow-hidden bg-[radial-gradient(ellipse_at_18%_0%,rgba(217,93,57,.15),transparent_54%),radial-gradient(ellipse_at_88%_45%,rgba(21,128,61,.08),transparent_48%),linear-gradient(120deg,#F2F0EB,#EAE7E0)]"><div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-lime/40 to-transparent" /></div>
        <div className="px-5 pb-5">
          <div className="-mt-8 flex items-end justify-between gap-3">
            <span className="rounded-full bg-gradient-to-br from-lime via-[#F0B09B] to-[#15803D] p-[3px] shadow-[0_8px_24px_-12px_rgba(168,65,35,.24)]"><UserAvatar currentUser size={82} className="border-4 border-[#FAF9F6] text-2xl" /></span>
            <span className={preferences.profile_visibility ? "rounded-full bg-lime/10 px-3 py-1.5 text-[9px] font-bold text-lime" : "rounded-full bg-zinc-800 px-3 py-1.5 text-[9px] font-bold text-zinc-400"}>
              {preferences.profile_visibility ? "PUBLIC PROFILE" : "PRIVATE PROFILE"}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black">{displayName}</h1>
            {profile.username.toLowerCase() === "koglesh" && (
              <span className="rounded-md border border-lime/20 bg-lime/[0.07] px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider text-lime">FOUNDER</span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-500">@{profile.username}</p>
          {preferences.bio && <p className="mt-3 text-sm leading-6 text-zinc-400">{preferences.bio}</p>}
          {preferences.primary_habit && <div className="mt-4 inline-flex rounded-full bg-lime/10 px-3 py-1.5 text-xs font-semibold text-lime">{preferences.primary_habit}</div>}
          <div className="mt-5 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-300">{profile.rank_tier}</span>
            <span className="font-mono text-zinc-500">{profile.xp_points.toLocaleString()} / {rankProgress.next.toLocaleString()} XP · {rankProgress.label}</span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-gradient-to-r from-[#D95D39] to-[#A84123] transition-all" style={{ width: rankProgress.progress + "%" }} />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2">
        <div className="surface-card rounded-2xl p-3 sm:p-4">
          <Flame size={16} className="text-amber" />
          <p className="mt-3 font-mono text-xl font-bold tabular-nums">{profile.current_streak}</p>
          <p className="mt-1 text-[9px] leading-4 text-zinc-500">Current streak</p>
        </div>
        <div className="surface-card rounded-2xl p-3 sm:p-4">
          <Trophy size={16} className="text-lime" />
          <p className="mt-3 font-mono text-xl font-bold tabular-nums">{bestStreakEver}</p>
          <p className="mt-1 text-[9px] leading-4 text-zinc-500">Best streak ever</p>
        </div>
        <div className="surface-card rounded-2xl p-3 sm:p-4">
          <ShieldCheck size={16} className="text-sky-400" />
          <p className="mt-3 font-mono text-xl font-bold tabular-nums">{totalVowsCompleted}</p>
          <p className="mt-1 text-[9px] leading-4 text-zinc-500">Total vows kept</p>
        </div>
      </section>

      <section className="surface-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold">Milestone shelf</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Earned through consistent daily check-ins.</p>
          </div>
          <Trophy size={17} className="text-[#D95D39]" />
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {([
            ["DAY_7", "Day 7"],
            ["DAY_14", "Day 14"],
            ["DAY_30", "Day 30"],
            ["DAY_100", "Day 100"],
          ] as const).map(([key, label]) => {
            const unlocked = (milestoneResult.data ?? []).some((milestone) => milestone.milestone_key === key);
            return (
              <div key={key} className={"rounded-xl border p-2 text-center " + (unlocked ? "border-[#D95D39]/30 bg-[#D95D39]/[0.08]" : "border-white/[0.06] bg-white/[0.02]")}>
                <Trophy size={17} className={"mx-auto " + (unlocked ? "text-[#D95D39]" : "text-zinc-700")} />
                <p className={"mt-2 text-[10px] font-bold " + (unlocked ? "text-[#F08A6B]" : "text-zinc-600")}>{label}</p>
                <p className="mt-1 text-[8px] font-semibold text-zinc-600">{unlocked ? "UNLOCKED" : "LOCKED"}</p>
              </div>
            );
          })}
        </div>
      </section>

      <HonestHistoryPanel days={days} />

      <section>
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-sm font-bold">Your proof history</h2>
            <p className="mt-1 text-[10px] text-zinc-500">Recent check-ins from your private squad record.</p>
          </div>
          <span className="text-[10px] text-zinc-600">{signedProofs.length} shown</span>
        </div>
        {signedProofs.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-zinc-700 p-6 text-center text-xs leading-5 text-zinc-500">
            Your check-in photos will appear here after you submit your first proof.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-2">
            {signedProofs.map((proof) => (
              <div key={proof.id} className="group relative aspect-square overflow-hidden rounded-xl border border-white/[0.06] bg-zinc-900">
                {proof.signedUrl ? (
                  <Image
                    src={proof.signedUrl}
                    alt={"Private check-in from " + proof.proof_date}
                    width={160}
                    height={160}
                    unoptimized
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-zinc-600"><ShieldCheck size={20} /></div>
                )}
                <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-1 text-[8px] font-mono text-white">
                  {proof.proof_date.slice(5)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

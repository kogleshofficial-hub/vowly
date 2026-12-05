import { redirect } from "next/navigation";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { AdjustCommitmentSheet } from "@/components/commitment/AdjustCommitmentSheet";
import { BetaFeedbackSection } from "@/components/beta/BetaFeedbackSection";
import { BETA_FEEDBACK_ENABLED } from "@/lib/betaFeedback";
import { DEFAULT_PREFERENCES } from "@/data/seedData";
import { createClient } from "@/lib/supabase/server";
import type { VowlyPreferences } from "@/types/vowly";

export default async function SettingsPage() {
  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");

  const [profileResult, preferencesResult, membershipResult] = await Promise.all([
    db.from("profiles").select("username").eq("id", user.id).single(),
    db.from("profile_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    db.rpc("get_my_squad_commitment_settings"),
  ]);

  if (!profileResult.data) redirect("/auth");

  const myCommitmentSettings = ((membershipResult.data ?? []) as {
    squad_id: string;
    habit_title: string;
    scheduled_days: string[] | null;
    is_paused: boolean;
    pause_resume_date: string | null;
    total_vows_completed: number;
    best_streak_ever: number;
  }[])[0] ?? null;

  const preferences = {
    ...DEFAULT_PREFERENCES,
    ...(preferencesResult.data ?? {}),
    display_name: preferencesResult.data?.display_name || profileResult.data.username,
  } as VowlyPreferences;
  const commitmentToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: preferences.timezone || "UTC",
  }).format(new Date());
  const { data: commitmentStatusRows } = myCommitmentSettings
    ? await db.rpc("get_squad_commitment_status", {
        p_squad_id: myCommitmentSettings.squad_id,
        p_log_date: commitmentToday,
      })
    : { data: [] as { user_id: string; status_code: string }[] };
  const isCommitmentPaused = ((commitmentStatusRows ?? []) as { user_id: string; status_code: string }[])
    .find((row) => row.user_id === user.id)?.status_code === "paused";

  return (
    <div className="w-full space-y-6">
      <header>
        <p className="text-[10px] font-bold tracking-[.18em] text-lime">YOUR ACCOUNT</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Settings and privacy</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-500">
          Manage your profile, privacy and daily schedule.
        </p>
      </header>
      {myCommitmentSettings && (
        <section className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="mb-3">
            <p className="telemetry text-[9px] text-lime">YOUR DAILY COMMITMENT</p>
            <h2 className="mt-2 text-sm font-bold">A schedule that can adapt.</h2>
            <p className="mt-1 text-[11px] leading-5 text-zinc-500">Adjust your target, choose your active days, or pause without losing earned progress.</p>
          </div>
          <AdjustCommitmentSheet
            squadId={myCommitmentSettings.squad_id}
            initialHabitTitle={myCommitmentSettings.habit_title}
            initialScheduledDays={(myCommitmentSettings.scheduled_days as string[] | null) ?? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
            isPaused={isCommitmentPaused}
            pauseResumeDate={myCommitmentSettings.pause_resume_date}
            totalVowsCompleted={myCommitmentSettings.total_vows_completed ?? 0}
            bestStreakEver={myCommitmentSettings.best_streak_ever ?? 0}
            today={commitmentToday}
          />
        </section>
      )}
      <SettingsPanel
        initialUsername={profileResult.data.username}
        initialPreferences={preferences}
      />
      {BETA_FEEDBACK_ENABLED && <BetaFeedbackSection variant="settings" />}
    </div>
  );
}

import { redirect } from "next/navigation";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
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

  const [profileResult, preferencesResult] = await Promise.all([
    db.from("profiles").select("username").eq("id", user.id).single(),
    db.from("profile_preferences").select("*").eq("user_id", user.id).maybeSingle(),
  ]);

  if (!profileResult.data) redirect("/auth");

  const preferences = {
    ...DEFAULT_PREFERENCES,
    ...(preferencesResult.data ?? {}),
    display_name: preferencesResult.data?.display_name || profileResult.data.username,
  } as VowlyPreferences;

  return (
    <div className="w-full space-y-6">
      <header>
        <p className="text-[10px] font-bold tracking-[.18em] text-lime">YOUR ACCOUNT</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Settings and privacy</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-500">
          Manage your profile, privacy and daily schedule.
        </p>
      </header>
      <SettingsPanel
        initialUsername={profileResult.data.username}
        initialPreferences={preferences}
      />
      {BETA_FEEDBACK_ENABLED && <BetaFeedbackSection variant="settings" />}
    </div>
  );
}

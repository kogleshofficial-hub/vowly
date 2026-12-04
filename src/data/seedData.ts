import type { DemoSquad, VowlyPreferences } from "@/types/vowly";

export const DEFAULT_PREFERENCES: VowlyPreferences = {
  display_name: "",
  bio: "",
  primary_habit: "",
  avatar_accent: "#A3E635",
  profile_visibility: false,
  auto_blur_squad_proofs: true,
  show_deadline_countdown: true,
  daily_deadline_hour: 23,
  reminders_enabled: false,
  reminder_time: "20:00",
  timezone: "UTC",
};

export const HABIT_SUGGESTIONS = [
  "Add Maths practice",
  "Read for 20 minutes",
  "Morning walk",
  "Language practice",
  "Focused study session",
  "Write one journal entry",
  "Practice an instrument",
  "Build a small coding project",
] as const;

export const ACCENT_OPTIONS = [
  { value: "#A3E635", label: "Lime" },
  { value: "#F59E0B", label: "Amber" },
  { value: "#60A5FA", label: "Blue" },
  { value: "#C084FC", label: "Violet" },
  { value: "#FB7185", label: "Rose" },
] as const;

export const DEMO_SQUAD_PREVIEW: DemoSquad = {
  name: "The 5AM Club",
  streak: 14,
  multiplier: 2.4,
  inviteCode: "DEMO05",
  demoOnly: true,
  members: [
    {
      id: "demo-maya",
      username: "maya",
      displayName: "Maya Chen",
      streak: 14,
      xp: 2450,
      status: "verified",
      demoOnly: true,
    },
    {
      id: "demo-ethan",
      username: "ethan",
      displayName: "Ethan Park",
      streak: 9,
      xp: 1860,
      status: "verified",
      demoOnly: true,
    },
    {
      id: "demo-koglesh",
      username: "koglesh",
      displayName: "Koglesh R. Murugan",
      streak: 14,
      xp: 2450,
      status: "pending",
      demoOnly: true,
    },
    {
      id: "demo-noah",
      username: "noah",
      displayName: "Noah James",
      streak: 6,
      xp: 920,
      status: "verified",
      demoOnly: true,
    },
  ],
};

export function createDemoHeatmap(): Array<{ date: string; intensity: number }> {
  const days: Array<{ date: string; intensity: number }> = [];
  const today = new Date();

  for (let offset = 89; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    const weekSeed = Math.floor(offset / 7);
    const daySeed = date.getDay();
    const intensity = (weekSeed + daySeed) % 5 === 0
      ? 0
      : (weekSeed + daySeed) % 4 === 0
        ? 1
        : (weekSeed + daySeed) % 3 === 0
          ? 2
          : 3;

    days.push({
      date: date.toISOString().slice(0, 10),
      intensity,
    });
  }

  return days;
}

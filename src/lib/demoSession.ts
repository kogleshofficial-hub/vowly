import type { VowlyProfileSettings } from "@/types/vowly";

export const DEMO_SESSION_COOKIE = "vowly_instant_demo";
export const DEMO_SESSION_STORAGE_KEY = "vowly:instant-demo:v1";
export const DEMO_USER_ID = "demo-koglesh";
export const DEMO_PROFILE_STORAGE_KEY = "vowly:profile:v1:" + DEMO_USER_ID;

export const DEFAULT_DEMO_PROFILE: VowlyProfileSettings = {
  displayName: "Koglesh R. Murugan",
  username: "koglesh",
  bio: "Building consistency, one day at a time.",
  avatarUrl: null,
  primaryHabit: "Solve 10 Add Maths Questions",
  isPublic: false,
  blurProofs: true,
  deadlineHour: 23,
  avatarAccent: "#A3E635",
  showDeadlineCountdown: true,
  remindersEnabled: false,
};

export function beginInstantDemoSession(): void {
  const session = {
    active: true,
    userId: DEMO_USER_ID,
    mode: "local-demo",
    createdAt: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(DEMO_SESSION_STORAGE_KEY, JSON.stringify(session));
    window.localStorage.setItem(DEMO_PROFILE_STORAGE_KEY, JSON.stringify(DEFAULT_DEMO_PROFILE));
  } catch {
    // The short-lived cookie still lets the server render the read-only demo.
  }

  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = DEMO_SESSION_COOKIE + "=1; Path=/; Max-Age=604800; SameSite=Lax" + secure;
}

export function endInstantDemoSession(): void {
  try {
    window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
  } catch {
    // Continue clearing the server-visible demo marker.
  }

  document.cookie = DEMO_SESSION_COOKIE + "=; Path=/; Max-Age=0; SameSite=Lax";
}

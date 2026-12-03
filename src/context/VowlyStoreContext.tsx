"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type {
  AccentColor,
  FeedFilter,
  VowlyProfileSettings,
} from "@/types/vowly";

interface LocalStoreState {
  feedFilter: FeedFilter;
  previewUnlocked: boolean;
}

interface VowlyStoreValue extends LocalStoreState {
  notificationsOpen: boolean;
  profile: VowlyProfileSettings;
  userId: string;
  loading: boolean;
  setFeedFilter: (filter: FeedFilter) => void;
  setPreviewUnlocked: (value: boolean) => void;
  setNotificationsOpen: (value: boolean) => void;
  updateProfile: (changes: Partial<VowlyProfileSettings>) => Promise<void>;
}

interface ProviderProps {
  children: ReactNode;
  userId: string;
  initialProfile: VowlyProfileSettings;
}

const STORAGE_KEY = "vowly:local-ui:v1";
const PROFILE_STORAGE_PREFIX = "vowly:profile:v1:";
const DEFAULT_STATE: LocalStoreState = {
  feedFilter: "squad",
  previewUnlocked: false,
};
const DEFAULT_ACCENT: AccentColor = "#A3E635";

const VowlyStoreContext = createContext<VowlyStoreValue | null>(null);

function parseStoredState(raw: string | null): LocalStoreState {
  if (!raw) return DEFAULT_STATE;
  try {
    const parsed = JSON.parse(raw) as Partial<LocalStoreState>;
    return {
      feedFilter:
        parsed.feedFilter === "public" || parsed.feedFilter === "following"
          ? parsed.feedFilter
          : "squad",
      previewUnlocked: parsed.previewUnlocked === true,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function normalizeProfile(value: Partial<VowlyProfileSettings>): VowlyProfileSettings {
  return {
    displayName: (value.displayName ?? "").trim().slice(0, 48),
    username: (value.username ?? "")
      .replace(/^@/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "")
      .slice(0, 24),
    bio: (value.bio ?? "").slice(0, 120),
    avatarUrl: value.avatarUrl || null,
    primaryHabit: (value.primaryHabit ?? "").trim().slice(0, 120),
    isPublic: value.isPublic === true,
    blurProofs: value.blurProofs !== false,
    deadlineHour: Math.min(23, Math.max(0, Number(value.deadlineHour ?? 23))),
    avatarAccent: value.avatarAccent ?? DEFAULT_ACCENT,
    showDeadlineCountdown: value.showDeadlineCountdown !== false,
    remindersEnabled: value.remindersEnabled === true,
  };
}

function profileFromRows(
  account: { username: string; avatar_url: string | null },
  preferences: {
    display_name: string | null;
    bio: string | null;
    primary_habit: string | null;
    profile_visibility: boolean | null;
    auto_blur_squad_proofs: boolean | null;
    daily_deadline_hour: number | null;
    avatar_accent: AccentColor | null;
    show_deadline_countdown: boolean | null;
    reminders_enabled: boolean | null;
  } | null,
): VowlyProfileSettings {
  return normalizeProfile({
    displayName: preferences?.display_name || account.username,
    username: account.username,
    bio: preferences?.bio ?? "",
    avatarUrl: account.avatar_url,
    primaryHabit: preferences?.primary_habit ?? "",
    isPublic: preferences?.profile_visibility ?? false,
    blurProofs: preferences?.auto_blur_squad_proofs ?? true,
    deadlineHour: preferences?.daily_deadline_hour ?? 23,
    avatarAccent: preferences?.avatar_accent ?? DEFAULT_ACCENT,
    showDeadlineCountdown: preferences?.show_deadline_countdown ?? true,
    remindersEnabled: preferences?.reminders_enabled ?? false,
  });
}

export function VowlyStoreProvider({
  children,
  userId,
  initialProfile,
}: ProviderProps) {
  const router = useRouter();
  const [state, setState] = useState<LocalStoreState>(DEFAULT_STATE);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profile, setProfile] = useState<VowlyProfileSettings>(() => normalizeProfile(initialProfile));
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  const storeProfile = useCallback((next: VowlyProfileSettings) => {
    setProfile(next);
    try {
      window.localStorage.setItem(
        PROFILE_STORAGE_PREFIX + userId,
        JSON.stringify(next),
      );
    } catch {
      // The signed-in database profile remains the account source of truth.
    }
  }, [userId]);

  const refreshProfile = useCallback(async () => {
    const db = createClient();
    const [accountResult, preferencesResult] = await Promise.all([
      db.from("profiles")
        .select("username,avatar_url")
        .eq("id", userId)
        .single(),
      db.from("profile_preferences")
        .select("display_name,bio,primary_habit,profile_visibility,auto_blur_squad_proofs,daily_deadline_hour,avatar_accent,show_deadline_countdown,reminders_enabled")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);

    if (accountResult.error) throw accountResult.error;
    if (preferencesResult.error) throw preferencesResult.error;
    if (!accountResult.data) throw new Error("Your VOWLY profile could not be found.");

    storeProfile(profileFromRows(
      accountResult.data,
      preferencesResult.data,
    ));
  }, [storeProfile, userId]);

  useEffect(() => {
    let active = true;
    let channel: RealtimeChannel | null = null;
    const db = createClient();

    async function initialize() {
      try {
        try {
          const rawProfile = window.localStorage.getItem(PROFILE_STORAGE_PREFIX + userId);
          if (rawProfile) {
            setProfile(normalizeProfile(JSON.parse(rawProfile) as Partial<VowlyProfileSettings>));
          }
          const rawState = window.localStorage.getItem(STORAGE_KEY);
          setState(parseStoredState(rawState));
        } catch {
          // Ignore malformed local browser data and load the account record.
        }
        if (active) setHydrated(true);

        await refreshProfile();
        if (!active) return;

        channel = db.channel("vowly-profile-" + userId)
          .on("postgres_changes", {
            event: "*",
            schema: "public",
            table: "profiles",
            filter: "id=eq." + userId,
          }, () => {
            void refreshProfile().then(() => {
              if (active) router.refresh();
            });
          })
          .on("postgres_changes", {
            event: "*",
            schema: "public",
            table: "profile_preferences",
            filter: "user_id=eq." + userId,
          }, () => {
            void refreshProfile().then(() => {
              if (active) router.refresh();
            });
          })
          .subscribe();
      } catch (error) {
        console.error("VOWLY profile sync could not start.", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    void initialize();

    return () => {
      active = false;
      if (channel) void db.removeChannel(channel);
    };
  }, [refreshProfile, router, userId]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The interface remains usable when local storage is unavailable.
    }
  }, [hydrated, state]);

  const setFeedFilter = useCallback((feedFilter: FeedFilter) => {
    setState((current) => ({ ...current, feedFilter }));
  }, []);

  const setPreviewUnlocked = useCallback((previewUnlocked: boolean) => {
    setState((current) => ({ ...current, previewUnlocked }));
  }, []);

  const updateProfile = useCallback(async (changes: Partial<VowlyProfileSettings>) => {
    const previous = profile;
    const next = normalizeProfile({ ...profile, ...changes });
    storeProfile(next);

    try {
      const db = createClient();
      const { error } = await db.rpc("update_my_vowly_profile", {
        p_username: next.username,
        p_display_name: next.displayName || next.username,
        p_bio: next.bio,
        p_avatar_url: next.avatarUrl,
        p_primary_habit: next.primaryHabit,
        p_is_public: next.isPublic,
        p_blur_proofs: next.blurProofs,
        p_deadline_hour: next.deadlineHour,
        p_avatar_accent: next.avatarAccent,
        p_show_deadline_countdown: next.showDeadlineCountdown,
        p_reminders_enabled: next.remindersEnabled,
      });

      if (error) throw error;
      storeProfile(next);
      router.refresh();
    } catch (error) {
      storeProfile(previous);
      throw error;
    }
  }, [profile, router, storeProfile]);

  const value = useMemo<VowlyStoreValue>(
    () => ({
      ...state,
      notificationsOpen,
      profile,
      userId,
      loading,
      setFeedFilter,
      setPreviewUnlocked,
      setNotificationsOpen,
      updateProfile,
    }),
    [
      state,
      notificationsOpen,
      profile,
      userId,
      loading,
      setFeedFilter,
      setPreviewUnlocked,
      updateProfile,
    ],
  );

  return (
    <VowlyStoreContext.Provider value={value}>
      {children}
    </VowlyStoreContext.Provider>
  );
}

export function useVowlyStore(): VowlyStoreValue {
  const context = useContext(VowlyStoreContext);
  if (!context) {
    throw new Error("useVowlyStore must be used inside VowlyStoreProvider.");
  }
  return context;
}

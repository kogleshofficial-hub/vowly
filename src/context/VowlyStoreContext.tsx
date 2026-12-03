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
import type { FeedFilter } from "@/types/vowly";

interface LocalStoreState {
  feedFilter: FeedFilter;
  previewUnlocked: boolean;
}

interface VowlyStoreValue extends LocalStoreState {
  notificationsOpen: boolean;
  setFeedFilter: (filter: FeedFilter) => void;
  setPreviewUnlocked: (value: boolean) => void;
  setNotificationsOpen: (value: boolean) => void;
}

const STORAGE_KEY = "vowly:local-ui:v1";
const DEFAULT_STATE: LocalStoreState = {
  feedFilter: "squad",
  previewUnlocked: false,
};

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

export function VowlyStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LocalStoreState>(DEFAULT_STATE);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Defer browser storage hydration to the next task so the initial server and
    // client render both use the same deterministic defaults.
    const timer = window.setTimeout(() => {
      try {
        const storedState = parseStoredState(window.localStorage.getItem(STORAGE_KEY));
        setState(storedState);
      } catch {
        setState(DEFAULT_STATE);
      } finally {
        setHydrated(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The interface remains usable when browser storage is unavailable.
    }
  }, [hydrated, state]);

  const setFeedFilter = useCallback((feedFilter: FeedFilter) => {
    setState((current) => ({ ...current, feedFilter }));
  }, []);

  const setPreviewUnlocked = useCallback((previewUnlocked: boolean) => {
    setState((current) => ({ ...current, previewUnlocked }));
  }, []);

  const value = useMemo<VowlyStoreValue>(
    () => ({
      ...state,
      notificationsOpen,
      setFeedFilter,
      setPreviewUnlocked,
      setNotificationsOpen,
    }),
    [state, notificationsOpen, setFeedFilter, setPreviewUnlocked],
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

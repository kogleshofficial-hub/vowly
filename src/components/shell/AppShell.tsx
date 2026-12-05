"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bell,
  Clock3,
  Camera,
  Check,
  Compass,
  Flame,
  Home,
  LockKeyhole,
  Settings,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  X,
  Copy,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { VowlyLogo } from "@/components/ui/VowlyLogo";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { NudgeButton } from "@/components/squad-growth";
import { BetaFeedbackSection } from "@/components/beta/BetaFeedbackSection";
import { BETA_FEEDBACK_ENABLED } from "@/lib/betaFeedback";
import { useVowlyStore } from "@/context/VowlyStoreContext";
import { createClient } from "@/lib/supabase/client";
import type { VowlyPreferences, VowlySquad } from "@/types/vowly";
import { HonestHistoryHeatmap, HonestHistoryLegend, type HonestHistoryDay } from "@/components/analytics/HonestHistoryPanel";

interface UserSummary {
  username: string;
  displayName: string;
  xp: number;
  currentStreak: number;
  avatarUrl: string | null;
  accent: string;
  graceShields?: number;
  daysTowardShield?: number;
}

interface TopUser {
  username: string;
  currentStreak: number;
  xp: number;
}



type InboxEntry = {
  id: string;
  kind: "nudge" | "note";
  senderName: string;
  message: string;
  createdAt: string;
};

interface AppShellProps {
  children: ReactNode;
  user: UserSummary;
  preferences: VowlyPreferences;
  squad: VowlySquad | null;
  topUsers: TopUser[];
  consistencyDays: HonestHistoryDay[];
  followThroughRate: number;
  totalVowsCompleted: number;
  bestStreakEver: number;
}

const navItems = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/explore", label: "Explore 24h", icon: Compass },
  { href: "/squads", label: "Squads", icon: Users },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

const mobileItems = [
  { href: "/dashboard", label: "Feed", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/verify", label: "Verify", icon: Camera },
  { href: "/squads", label: "Squads", icon: Users },
  { href: "/profile", label: "Profile", icon: UserRound },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/dashboard"
    ? pathname === "/dashboard"
    : pathname === href || pathname.startsWith(href + "/");
}

function FounderPill({ username }: { username: string }) {
  if (username.toLowerCase() !== "koglesh") return null;
  return (
    <span className="rounded-md border border-lime/20 bg-lime/[0.07] px-1.5 py-0.5 text-[8px] font-extrabold tracking-[.14em] text-lime">
      FOUNDER
    </span>
  );
}

function Avatar({
  name,
  image,
  accent,
  size = "h-9 w-9",
  currentUser = false,
}: {
  name: string;
  image: string | null;
  accent: string;
  size?: string;
  currentUser?: boolean;
}) {
  const dimension = size === "h-7 w-7" ? 28 : size === "h-6 w-6" ? 24 : 36;
  return <UserAvatar name={name} username={name} avatarUrl={image} accent={accent} size={dimension} currentUser={currentUser} />;
}

function CountdownCard({
  deadlineHour,
  completed,
}: {
  deadlineHour: number;
  completed: boolean;
}) {
  const [now, setNow] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const update = () => setNow(Date.now());
    const frame = window.requestAnimationFrame(update);
    const timer = window.setInterval(update, 1000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, [mounted]);

  const target = useMemo(() => {
    if (now === null) return null;
    const value = new Date(now);
    value.setHours(deadlineHour, 0, 0, 0);
    return value.getTime();
  }, [deadlineHour, now]);

  const remaining = target === null || now === null
    ? 0
    : Math.max(0, target - now);
  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const countdown = [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
  const color = completed
    ? "#A3E635"
    : !mounted
      ? "#52525B"
      : remaining < 2 * 60 * 60 * 1000
        ? "#C94A32"
        : "#D95D39";
  const progress = Math.min(1, remaining / (24 * 60 * 60 * 1000));
  const circumference = 2 * Math.PI * 27;

  return (
    <section className="surface-card surface-card-hover rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold tracking-[.17em] text-zinc-500">
          DAILY DEADLINE
        </p>
        <span className="rounded-md border border-white/[0.08] px-2 py-1 text-[9px] text-zinc-500">
          LOCAL TIME
        </span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative h-[72px] w-[72px] shrink-0">
          <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
            <circle cx="32" cy="32" r="27" stroke="#E8E6E0" strokeWidth="4" fill="none" />
            <circle
              cx="32"
              cy="32"
              r="27"
              stroke={color}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              fill="none"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center">
            {completed ? (
              <Check size={22} style={{ color }} />
            ) : (
              <LockKeyhole size={19} style={{ color }} />
            )}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[25px] font-bold tabular-nums tracking-tight" style={{ color }}>
            {completed ? "DONE" : mounted ? countdown : "--:--:--"}
          </p>
          <p className="mt-1 text-[11px] leading-4 text-zinc-500">
            {completed
              ? "Verified Today"
              : mounted && now !== null && remaining === 0
                ? "The selected deadline has passed."
                : "Due Tonight"}
          </p>
        </div>
      </div>
    </section>
  );
}

function RightContextPanel({
  squad,
  topUsers,
  consistencyDays,
  followThroughRate,
  totalVowsCompleted,
  bestStreakEver,
  currentStreak,
  graceShields,
  daysTowardShield,
}: {
  squad: VowlySquad | null;
  topUsers: TopUser[];
  consistencyDays: HonestHistoryDay[];
  followThroughRate: number;
  totalVowsCompleted: number;
  bestStreakEver: number;
  currentStreak: number;
  graceShields: number;
  daysTowardShield: number;
}) {
  const { userId, profile } = useVowlyStore();
  const [copied, setCopied] = useState(false);
  const activeToday = squad?.members.filter((member) => member.verifiedToday).length ?? 0;
  const squadSize = squad?.members.length ?? 0;
  const momentum = squadSize > 0 ? activeToday / squadSize : 0;
  const momentumCircumference = 2 * Math.PI * 17;

  async function copyInvite() {
    if (!squad) return;
    const value = window.location.origin + "/auth?invite=" + encodeURIComponent(squad.inviteCode);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <aside className="hardware-context-rail fixed right-0 top-0 hidden h-screen w-[340px] flex-col gap-4 overflow-y-auto border-l border-[#111315]/[0.08] bg-white/80 px-5 py-7 shadow-[-8px_0_28px_-24px_rgba(17,19,21,0.18)] xl:flex">
      <section className="surface-card rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold tracking-[.16em] text-zinc-500">CONSISTENCY</p>
            <h3 className="mt-1 text-sm font-bold">Last 90 days</h3>
          </div>
          <div className="text-right">
            <p className="font-mono text-2xl font-bold tabular-nums text-lime">{followThroughRate}%</p>
            <p className="text-[9px] text-zinc-500">Follow-through</p>
          </div>
        </div>
        <HonestHistoryHeatmap days={consistencyDays} compact />
        <HonestHistoryLegend compact />
        <div className="mt-3 flex items-center justify-between text-[9px] text-zinc-500">
          <span>90-day activity</span>
          <span className="font-mono tabular-nums">{consistencyDays.filter((day) => day.status === "completed").length}/90 days</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-1.5 border-t border-white/[0.07] pt-3">
          <div className="min-w-0">
            <p className="text-[7px] font-bold tracking-[0.12em] text-zinc-500">CURRENT</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-lime">{currentStreak}</p>
            <p className="text-[8px] text-zinc-500">Streak</p>
          </div>
          <div className="min-w-0">
            <p className="text-[7px] font-bold tracking-[0.12em] text-zinc-500">LIFETIME</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-zinc-100">{totalVowsCompleted}</p>
            <p className="text-[8px] text-zinc-500">Vows kept</p>
          </div>
          <div className="min-w-0">
            <p className="text-[7px] font-bold tracking-[0.12em] text-zinc-500">PERSONAL BEST</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-zinc-100">{bestStreakEver}</p>
            <p className="text-[8px] text-zinc-500">Days</p>
          </div>
        </div>
      </section>

      <section className="surface-card rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[.16em] text-zinc-500">GRACE SHIELD</p>
            <h3 className="mt-1 text-sm font-bold">Your buffer, earned</h3>
          </div>
          <span className="rounded-full bg-[#FEF3C7] px-2.5 py-1.5 font-mono text-[10px] font-extrabold tabular-nums text-[#B45309]">{graceShields}/3</span>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-1.5" aria-label={daysTowardShield + " of 7 days toward next Grace Shield"}>
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index} className={"h-2 rounded-full " + (index < Math.min(7, daysTowardShield) ? "bg-[#D95D39]" : "bg-[#EAE7E0]")} />
          ))}
        </div>
        <p className="mt-2 text-right font-mono text-[9px] tabular-nums text-zinc-500">{Math.min(7, daysTowardShield)} / 7 days to next shield</p>
      </section>

      {profile.showDeadlineCountdown && (
        <CountdownCard
          deadlineHour={profile.deadlineHour}
          completed={Boolean(squad?.completedToday)}
        />
      )}

      <section className="surface-card surface-card-hover rounded-2xl p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold tracking-[.17em] text-zinc-500">
              ACTIVE SQUAD
            </p>
            <h3 className="mt-2 text-sm font-bold">
              {squad?.name ?? "No active squad"}
            </h3>
            <p className="mt-1 text-[11px] text-zinc-500">
              {squad
                ? squad.streak + "d streak · " + squad.multiplier.toFixed(1) + "x squad multiplier"
                : "Create a squad or join with an invite code."}
            </p>
          </div>
          <Users size={17} className="text-lime" />
        </div>
        {squad && (
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#F3F2EE] p-3">
            <svg viewBox="0 0 44 44" className="h-12 w-12 shrink-0 -rotate-90" role="img" aria-label={activeToday + " of " + squadSize + " squad members checked in today"}>
              <circle cx="22" cy="22" r="17" fill="none" stroke="#E2E0DA" strokeWidth="4" />
              <circle cx="22" cy="22" r="17" fill="none" stroke="#D95D39" strokeWidth="4" strokeLinecap="round" strokeDasharray={momentumCircumference} strokeDashoffset={momentumCircumference * (1 - momentum)} />
            </svg>
            <div>
              <p className="text-xs font-bold">Squad momentum</p>
              <p className="mt-1 text-[10px] text-zinc-500">{activeToday}/{squadSize} teammates checked in today</p>
            </div>
          </div>
        )}
        {squad ? (
          <>
            <div className="mt-4 space-y-3">
              {squad.members.slice(0, 4).map((member) => (
                <div key={member.userId} className="flex items-center gap-2.5">
                  <Avatar
                    name={member.displayName || member.username}
                    image={member.avatarUrl}
                    accent="#27272A"
                    size="h-7 w-7"
                    currentUser={member.userId === userId}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-zinc-300">
                      {member.displayName || member.username}
                    </p>
                    <p className="truncate text-[9px] text-zinc-600">
                      {member.habitTitle}
                    </p>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className={member.verifiedToday ? "text-[8px] font-bold tracking-wider text-lime" : "text-[8px] font-bold tracking-wider text-amber"}>
                      {member.verifiedToday ? "VERIFIED" : "PENDING"}
                    </span>
                    {!member.verifiedToday && member.userId !== userId && (
                      <NudgeButton recipientId={member.userId} />
                    )}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={copyInvite}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 py-2.5 text-xs font-semibold text-zinc-300 transition hover:border-lime/40 hover:text-lime active:scale-[.98]"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied" : "Private invite link"}
            </button>
          </>
        ) : (
          <Link href="/dashboard" className="mt-4 block rounded-xl bg-lime py-2.5 text-center text-xs font-bold text-ink">
            Open squad setup
          </Link>
        )}
      </section>

      <section className="surface-card rounded-2xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[.16em] text-zinc-500">WEEKLY REVIEW</p>
            <h3 className="mt-1 text-sm font-bold text-zinc-950">Weekly Squad Recap</h3>
            <p className="mt-1 text-[10px] leading-5 text-zinc-500">Review your squad&apos;s real check-ins, returns and shared rhythm.</p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Clock3 size={17} /></span>
        </div>
        <Link href="/squads" className="mt-4 flex min-h-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-[10px] font-semibold text-zinc-700 transition hover:border-emerald-300 hover:text-emerald-700">
          Open squad recap <ArrowRight size={13} className="ml-2" />
        </Link>
      </section>

      <section className="surface-card surface-card-hover rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold tracking-[.17em] text-zinc-500">
            PUBLIC STREAKS
          </p>
          <Flame size={16} className="text-amber" />
        </div>
        {topUsers.length > 0 ? (
          <div className="mt-3 space-y-3">
            {topUsers.slice(0, 3).map((entry, index) => (
              <div key={entry.username} className="flex items-center gap-2.5">
                <span className="w-5 font-mono text-xs text-zinc-600">
                  {index === 0 ? "🥇" : index === 1 ? "🥈" : "🥉"}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-300">
                  @{entry.username}
                </span>
                <span className="font-mono text-xs font-bold text-amber">
                  {entry.currentStreak}d
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs leading-5 text-zinc-500">
            Public profiles will appear here when members choose to be visible.
          </p>
        )}
        <Link href="/leaderboard" className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs font-semibold text-lime">
          View full leaderboard <Trophy size={14} />
        </Link>
      </section>

      {BETA_FEEDBACK_ENABLED && <BetaFeedbackSection />}

      <div className="mt-auto rounded-xl border border-white/[0.06] p-3">
        <p className="text-[10px] leading-5 text-zinc-600">
          VOWLY · Prove Your Word
        </p>
        <p className="text-[10px] leading-5 text-zinc-500">
          © 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.
        </p>
      </div>
    </aside>
  );
}

export function AppShell({
  children,
  user,
  squad,
  topUsers,
  consistencyDays,
  followThroughRate,
  totalVowsCompleted,
  bestStreakEver,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    notificationsOpen,
    setNotificationsOpen,
    profile,
    userId,
  } = useVowlyStore();
  const liveUser = {
    ...user,
    username: profile.username || user.username,
    displayName: profile.displayName || profile.username || user.displayName,
    avatarUrl: profile.avatarUrl,
    accent: profile.avatarAccent,
  };

  const [inboxEvents, setInboxEvents] = useState<InboxEntry[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  function openActivityDrawer() {
    const activeElement = document.activeElement;
    returnFocusRef.current = activeElement instanceof HTMLElement ? activeElement : null;
    setNotificationsOpen(true);
  }

  useEffect(() => {
    if (!notificationsOpen) {
      returnFocusRef.current?.focus();
      return;
    }

    const focusFrame = window.requestAnimationFrame(() => drawerCloseRef.current?.focus());

    function handleDrawerKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const drawer = document.getElementById("vowly-activity-drawer");
      const focusable = drawer?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleDrawerKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleDrawerKeyDown);
    };
  }, [notificationsOpen, setNotificationsOpen]);

  useEffect(() => {
    if (!notificationsOpen) return;
    let active = true;

    async function loadInbox() {
      setInboxLoading(true);
      setInboxError("");
      try {
        if (!squad?.id || !userId) {
          if (active) setInboxEvents([]);
          return;
        }

        const db = createClient();
        const [nudgesResult, notesResult] = await Promise.all([
          db.from("squad_nudges")
            .select("id,sender_id,created_at")
            .eq("squad_id", squad.id)
            .eq("recipient_id", userId)
            .order("created_at", { ascending: false })
            .limit(8),
          db.from("squad_encouragements")
            .select("id,sender_id,message,created_at")
            .eq("squad_id", squad.id)
            .eq("recipient_id", userId)
            .order("created_at", { ascending: false })
            .limit(8),
        ]);
        if (nudgesResult.error) throw nudgesResult.error;
        if (notesResult.error) throw notesResult.error;

        const nudges = nudgesResult.data ?? [];
        const notes = notesResult.data ?? [];
        const senderIds = Array.from(new Set([
          ...nudges.map((entry) => entry.sender_id),
          ...notes.map((entry) => entry.sender_id),
        ]));

        const peerMap = new Map<string, { username: string; display_name: string | null }>();
        if (senderIds.length > 0) {
          const { data: peers, error: peersError } = await db.from("squad_peer_profiles")
            .select("user_id,username,display_name")
            .in("user_id", senderIds);
          if (peersError) throw peersError;
          for (const peer of peers ?? []) {
            peerMap.set(peer.user_id, { username: peer.username, display_name: peer.display_name });
          }
        }

        const events: InboxEntry[] = [
          ...nudges.map((entry) => {
            const peer = peerMap.get(entry.sender_id);
            return {
              id: "nudge-" + entry.id,
              kind: "nudge" as const,
              senderName: peer?.display_name || peer?.username || "A teammate",
              message: "sent you a check-in nudge.",
              createdAt: entry.created_at,
            };
          }),
          ...notes.map((entry) => {
            const peer = peerMap.get(entry.sender_id);
            return {
              id: "note-" + entry.id,
              kind: "note" as const,
              senderName: peer?.display_name || peer?.username || "A teammate",
              message: entry.message,
              createdAt: entry.created_at,
            };
          }),
        ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 8);

        if (active) setInboxEvents(events);
      } catch (cause) {
        if (active) {
          setInboxError(cause instanceof Error ? cause.message : "Recent squad activity could not be loaded.");
        }
      } finally {
        if (active) setInboxLoading(false);
      }
    }

    void loadInbox();
    return () => { active = false; };
  }, [notificationsOpen, squad?.id, userId]);

  useEffect(() => {
    if (!mounted) return;
    let active = true;
    async function syncBrowserTimezone() {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!active || !user) return;
      const { data: preferences, error } = await db.from("profile_preferences")
        .select("timezone")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active || error || preferences?.timezone === timezone || !preferences) return;
      const { error: updateError } = await db.from("profile_preferences")
        .update({ timezone })
        .eq("user_id", user.id);
      if (!active || updateError) return;
      router.refresh();
    }
    void syncBrowserTimezone();
    return () => { active = false; };
  }, [mounted, router]);

  const activeLabel = navItems.find((item) => isActive(pathname, item.href))?.label ?? "Home Feed";

  return (
    <div className="vowly-app-shell min-h-screen bg-canvas text-ink">
      <header className="hardware-topbar fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-[#111315]/[0.08] bg-[#FAF9F6]/85 px-4 backdrop-blur-xl xl:hidden">
        <VowlyLogo size="sm" />
        <div className="flex items-center gap-2">
          <Link href="/profile" aria-label="Open profile"><UserAvatar currentUser size={30} /></Link>
          <Link href="/settings" aria-label="Open settings" className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600"><Settings size={15} /></Link>
          <span className="rounded-full border border-amber/20 bg-amber/[0.07] px-2.5 py-1.5 text-[10px] font-bold text-amber">
            <Flame size={11} className="mr-1 inline" />{liveUser.currentStreak}d
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[9px] font-semibold text-emerald-800">
            <ShieldCheck size={11} />{liveUser.graceShields ?? 0}
          </span>
          <span className="rounded-full border border-white/[0.08] px-2.5 py-1.5 font-mono text-[10px] text-lime">
            {liveUser.xp.toLocaleString("en-US")} XP
          </span>
          <button
            type="button"
            onClick={openActivityDrawer}
            aria-label="Open recent squad activity"
            aria-expanded={notificationsOpen}
            aria-controls="vowly-activity-drawer"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] text-zinc-300"
          >
            <Bell size={17} />
          </button>
        </div>
      </header>

      <aside className="hidden">
        <Link href="/dashboard" aria-label="VOWLY home">
          <VowlyLogo size="sm" wordmark={false} />
        </Link>
        <nav className="mt-9 flex flex-1 flex-col items-center gap-3">
          {mobileItems.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                className={"relative flex h-11 w-11 items-center justify-center rounded-xl transition " + (active ? "text-lime" : "text-zinc-500 hover:bg-[#F3F2EE] hover:text-[#111315]")}
              >
                {active && (
                  <motion.span
                    layoutId="tablet-active-nav"
                    className="absolute inset-0 rounded-xl border border-lime/20 bg-lime/[0.08]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon size={19} className="relative z-10" />
              </Link>
            );
          })}
        </nav>
        <UserAvatar currentUser size={36} />
      </aside>

      <aside className="hardware-nav-rail fixed left-0 top-0 z-30 hidden h-screen w-[248px] flex-col border-r border-[#111315]/[0.08] bg-white/75 px-5 py-7 shadow-[8px_0_28px_-24px_rgba(17,19,21,0.14)] xl:flex">
        <Link href="/dashboard" className="block">
          <VowlyLogo size="lg" />
          <p className="ml-[50px] mt-1 text-[10px] tracking-wide text-zinc-500">
            Keep the promise. Never quit alone.
          </p>
        </Link>
        <Link
          href="/verify"
          className="btn-primary mt-8 flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm transition"
        >
          <Camera size={17} /> + Quick Check-In
        </Link>
        <p className="ml-3 mt-8 text-[9px] font-extrabold tracking-[0.16em] text-[#7E8591]">YOUR WORKSPACE</p>
        <nav className="mt-3 flex flex-col gap-1">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={"relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition " + (active ? "text-lime" : "text-zinc-400 hover:bg-[#F3F2EE] hover:text-[#111315]")}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-xl border border-lime/15 bg-lime/[0.07]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon size={18} className="relative z-10" />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="surface-card mt-auto rounded-2xl p-3">
          <div className="flex items-center gap-2.5">
            <UserAvatar currentUser size={36} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-bold">{liveUser.displayName}</p>
                <FounderPill username={liveUser.username} />
              </div>
              <p className="mt-0.5 truncate text-[10px] text-zinc-500">@{liveUser.username}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#111315]/[0.08] pt-3">
            <div className="min-w-0"><p className="text-[10px] font-semibold text-[#4E545F]">{liveUser.currentStreak} day streak</p><p className="mt-0.5 truncate font-mono text-[9px] tabular-nums text-[#7E8591]">{liveUser.xp.toLocaleString("en-US")} XP · {liveUser.graceShields ?? 0} shields</p></div>
            <span className={profile.isPublic ? "shrink-0 rounded-md bg-lime/10 px-2 py-1 text-[9px] font-bold text-lime" : "shrink-0 rounded-md bg-[#F2F0EB] px-2 py-1 text-[9px] font-bold text-[#4E545F]"}>
              {profile.isPublic ? "PUBLIC" : "PRIVATE"}
            </span>
          </div>
        </div>
      </aside>

      <div className="mx-auto min-h-screen w-full pt-14 xl:pt-0 xl:pl-[248px] xl:pr-[340px]">
        <div className="mx-auto min-h-screen w-full max-w-[620px] px-4 pb-28 pt-5 sm:px-6 xl:pb-10 xl:pt-7">
          <div className="mb-5 hidden items-center justify-between border-b border-white/[0.06] pb-4 xl:flex">
            <div>
              <p className="text-[10px] font-bold tracking-[.18em] text-zinc-500">VOWLY WORKSPACE</p>
              <p className="mt-1 text-sm font-semibold text-zinc-200">{activeLabel}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-amber/15 bg-amber/[0.06] px-3 py-1.5 text-[11px] font-bold text-amber">
                <Flame size={12} className="mr-1 inline" />{liveUser.currentStreak} day streak
              </span>
              <span className="rounded-full border border-white/[0.08] px-3 py-1.5 font-mono text-[11px] text-lime">
                {liveUser.xp.toLocaleString("en-US")} XP
              </span>
              <button
                type="button"
                onClick={openActivityDrawer}
                aria-label="Open recent squad activity"
                aria-expanded={notificationsOpen}
                aria-controls="vowly-activity-drawer"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] text-zinc-400 hover:text-white"
              >
                <Bell size={16} />
              </button>
            </div>
          </div>

          {children}

          {BETA_FEEDBACK_ENABLED && (pathname === "/dashboard" || pathname === "/explore") && (
            <div className="mt-6 xl:hidden">
              <BetaFeedbackSection />
            </div>
          )}

          <footer className="architectural-footer mt-10 border-t border-zinc-200 pt-4">
            © 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.
          </footer>
        </div>
      </div>

      <RightContextPanel
        squad={squad}
        topUsers={topUsers}
        consistencyDays={consistencyDays}
        followThroughRate={followThroughRate}
        totalVowsCompleted={totalVowsCompleted}
        bestStreakEver={bestStreakEver}
        currentStreak={liveUser.currentStreak}
        graceShields={liveUser.graceShields ?? 0}
        daysTowardShield={liveUser.daysTowardShield ?? 0}
      />

      <nav className="hardware-mobile-tabs fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t border-[#111315]/[0.08] bg-[#FAF9F6]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl xl:hidden">
        {mobileItems.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          if (item.href === "/verify") {
            return (
              <Link key={item.href} href={item.href} aria-label="Open camera check-in" className="flex items-center justify-center">
                <span className="btn-primary flex h-12 w-12 -translate-y-2 items-center justify-center rounded-2xl shadow-[0_0_22px_rgba(163,230,53,.18)]">
                  <Camera size={21} strokeWidth={2.5} />
                </span>
              </Link>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={"flex flex-col items-center justify-center gap-1 text-[9px] font-semibold transition " + (active ? "text-lime" : "text-zinc-500")}
            >
              {item.href === "/profile" ? (
                <UserAvatar currentUser size={24} />
              ) : (
                <Icon size={19} />
              )}
              {item.label}
            </Link>
          );
        })}
      </nav>

      <AnimatePresence>
        {notificationsOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close recent squad activity"
              className="fixed inset-0 z-50 cursor-default bg-black/55 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setNotificationsOpen(false)}
            />
            <motion.aside
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.18 }}
              id="vowly-activity-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="vowly-activity-title"
              className="hardware-drawer fixed bottom-0 right-0 top-0 z-[60] w-full max-w-sm overflow-y-auto border-l border-[#111315]/[0.08] bg-white p-5 text-[#111315] shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-bold tracking-[0.16em] text-[#A84123]">YOUR SQUAD</p>
                  <h2 id="vowly-activity-title" className="mt-1 text-base font-bold">Recent activity</h2>
                </div>
                <button
                  ref={drawerCloseRef}
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  aria-label="Close recent squad activity"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#111315]/[0.10] text-[#525866] transition hover:bg-[#F2F0EB] hover:text-[#111315]"
                >
                  <X size={17} />
                </button>
              </div>
              <div className="mt-6">
                {inboxLoading ? (
                  <div className="rounded-2xl border border-[#111315]/[0.08] bg-[#F7F6F2] p-5 text-center">
                    <p className="text-sm font-semibold">Loading squad activity…</p>
                  </div>
                ) : inboxError ? (
                  <div className="rounded-2xl border border-[#D95D39]/20 bg-[#D95D39]/[0.06] p-4">
                    <p role="alert" className="text-xs leading-5 text-[#8F351E]">{inboxError}</p>
                    <button type="button" onClick={() => setNotificationsOpen(false)} className="mt-3 text-xs font-semibold text-[#A84123]">Close and try again</button>
                  </div>
                ) : inboxEvents.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#111315]/[0.14] bg-[#F7F6F2] px-5 py-8 text-center">
                    <ShieldCheck size={24} className="mx-auto text-[#15803D]" />
                    <p className="mt-3 text-sm font-semibold">{squad ? "No direct messages yet" : "Your squad starts here"}</p>
                    <p className="mt-1 text-xs leading-5 text-[#626A75]">
                      {squad
                        ? "Check-in nudges and supportive notes from your squad will appear here."
                        : "Join or create a squad to receive check-in nudges and supportive notes."}
                    </p>
                    {!squad && <Link href="/squads" onClick={() => setNotificationsOpen(false)} className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-[#D95D39] px-4 text-xs font-bold text-white">Explore squads</Link>}
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {inboxEvents.map((event) => (
                      <li key={event.id} className="rounded-2xl border border-[#111315]/[0.08] bg-[#FAF9F6] p-4">
                        <div className="flex items-center justify-between gap-3">
                          <span className="rounded-full bg-[#D95D39]/[0.09] px-2 py-1 text-[8px] font-extrabold tracking-[0.10em] text-[#A84123]">
                            {event.kind === "nudge" ? "CHECK-IN NUDGE" : "SUPPORT NOTE"}
                          </span>
                          <time className="shrink-0 text-[9px] text-[#626A75]" dateTime={event.createdAt}>
                            {mounted ? new Date(event.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "recently"}
                          </time>
                        </div>
                        <p className="mt-3 text-xs leading-5 text-[#303640]">
                          <span className="font-bold text-[#111315]">{event.senderName}</span>{" "}
                          {event.message}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                {inboxEvents.length > 0 && (
                  <Link href="/dashboard#home-feed" onClick={() => setNotificationsOpen(false)} className="mt-5 flex min-h-11 items-center justify-center rounded-xl border border-[#111315]/[0.10] bg-white text-xs font-semibold text-[#525866] transition hover:border-[#D95D39]/35 hover:text-[#A84123]">
                    Open squad feed
                  </Link>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

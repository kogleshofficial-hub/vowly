"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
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
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { VowlyLogo } from "@/components/ui/VowlyLogo";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { NudgeButton } from "@/components/squad-growth";
import { BetaFeedbackSection } from "@/components/beta/BetaFeedbackSection";
import { BETA_FEEDBACK_ENABLED } from "@/lib/betaFeedback";
import { useVowlyStore } from "@/context/VowlyStoreContext";
import type { VowlyPreferences, VowlySquad } from "@/types/vowly";

interface UserSummary {
  username: string;
  displayName: string;
  xp: number;
  currentStreak: number;
  avatarUrl: string | null;
  accent: string;
}

interface TopUser {
  username: string;
  currentStreak: number;
  xp: number;
}

interface AppShellProps {
  children: ReactNode;
  user: UserSummary;
  preferences: VowlyPreferences;
  squad: VowlySquad | null;
  topUsers: TopUser[];
}

const navItems = [
  { href: "/dashboard", label: "Home Feed", icon: Home },
  { href: "/explore", label: "Explore Public", icon: Compass },
  { href: "/squads", label: "My Squads", icon: Users },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/profile", label: "Profile & Heatmap", icon: UserRound },
  { href: "/settings", label: "Settings & Privacy", icon: Settings },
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
    const update = () => setNow(Date.now());
    update();
    const frame = window.requestAnimationFrame(() => setMounted(true));
    const timer = window.setInterval(update, 1000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, []);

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
    : remaining < 2 * 60 * 60 * 1000
      ? "#EF4444"
      : "#F59E0B";
  const progress = Math.min(1, remaining / (24 * 60 * 60 * 1000));
  const circumference = 2 * Math.PI * 27;

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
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
            <circle cx="32" cy="32" r="27" stroke="#27272A" strokeWidth="4" fill="none" />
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
              ? "Your check-in is recorded for today."
              : now !== null && remaining === 0
                ? "The selected deadline has passed."
                : "Time remaining to check in."}
          </p>
        </div>
      </div>
    </section>
  );
}

function RightContextPanel({
  squad,
  topUsers,
}: {
  squad: VowlySquad | null;
  topUsers: TopUser[];
}) {
  const { userId, profile } = useVowlyStore();
  const [copied, setCopied] = useState(false);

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
    <aside className="fixed right-0 top-0 hidden h-screen w-[340px] flex-col gap-4 overflow-y-auto border-l border-white/[0.08] bg-[#09090B] px-5 py-6 xl:flex">
      {profile.showDeadlineCountdown && (
        <CountdownCard
          deadlineHour={profile.deadlineHour}
          completed={Boolean(squad?.completedToday)}
        />
      )}

      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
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
              {copied ? "Copied!" : "Copy invite link"}
            </button>
          </>
        ) : (
          <Link href="/dashboard" className="mt-4 block rounded-xl bg-lime py-2.5 text-center text-xs font-bold text-ink">
            Open squad setup
          </Link>
        )}
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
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
                  {String(index + 1).padStart(2, "0")}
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
        <p className="text-[10px] text-zinc-600">
          Built by Koglesh R. Murugan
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
}: AppShellProps) {
  const pathname = usePathname();
  const {
    notificationsOpen,
    setNotificationsOpen,
    profile,
  } = useVowlyStore();
  const liveUser = {
    ...user,
    username: profile.username || user.username,
    displayName: profile.displayName || profile.username || user.displayName,
    avatarUrl: profile.avatarUrl,
    accent: profile.avatarAccent,
  };

  const activeLabel = navItems.find((item) => isActive(pathname, item.href))?.label ?? "Home Feed";

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-50">
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#09090B]/85 px-4 backdrop-blur-xl md:hidden">
        <VowlyLogo size="sm" />
        <div className="flex items-center gap-2">
          <Link href="/profile" aria-label="Open profile"><UserAvatar currentUser size={30} /></Link>
          <span className="rounded-full border border-amber/20 bg-amber/[0.07] px-2.5 py-1.5 text-[10px] font-bold text-amber">
            <Flame size={11} className="mr-1 inline" />{user.currentStreak}d
          </span>
          <span className="rounded-full border border-white/[0.08] px-2.5 py-1.5 font-mono text-[10px] text-lime">
            {user.xp.toLocaleString()} XP
          </span>
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            aria-label="Open notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] text-zinc-300"
          >
            <Bell size={17} />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-lime" />
          </button>
        </div>
      </header>

      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-[76px] flex-col items-center border-r border-white/[0.08] bg-[#09090B] py-6 md:flex xl:hidden">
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
                className={"relative flex h-11 w-11 items-center justify-center rounded-xl transition " + (active ? "text-lime" : "text-zinc-500 hover:bg-white/[0.05] hover:text-white")}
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

      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-64 flex-col border-r border-white/[0.08] bg-[#09090B] px-5 py-6 xl:flex">
        <Link href="/dashboard" className="block">
          <VowlyLogo size="lg" />
          <p className="ml-[50px] mt-1 text-[10px] tracking-wide text-zinc-500">
            Keep the promise.
          </p>
        </Link>
        <Link
          href="/verify"
          className="mt-8 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-lime px-4 text-sm font-extrabold text-ink transition hover:bg-lime/90 active:scale-[.97]"
        >
          <Camera size={17} /> Snap Daily Proof
        </Link>
        <nav className="mt-7 flex flex-col gap-1">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={"relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition " + (active ? "text-lime" : "text-zinc-400 hover:bg-white/[0.04] hover:text-white")}
              >
                {active && (
                  <motion.span
                    layoutId="activeNavPill"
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
        <div className="mt-auto rounded-2xl border border-white/[0.08] bg-[#111114] p-3">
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
          <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-3">
            <span className="text-[10px] text-zinc-500">Profile visibility</span>
            <span className={profile.isPublic ? "rounded-md bg-lime/10 px-2 py-1 text-[9px] font-bold text-lime" : "rounded-md bg-zinc-800 px-2 py-1 text-[9px] font-bold text-zinc-400"}>
              {profile.isPublic ? "PUBLIC" : "PRIVATE"}
            </span>
          </div>
        </div>
      </aside>

      <div className="mx-auto min-h-screen w-full pt-14 md:pl-[76px] md:pt-0 xl:pl-64 xl:pr-[340px]">
        <div className="mx-auto min-h-screen w-full max-w-[640px] px-4 pb-28 pt-5 md:px-6 md:pb-10 md:pt-7">
          <div className="mb-5 hidden items-center justify-between border-b border-white/[0.06] pb-4 md:flex">
            <div>
              <p className="text-[10px] font-bold tracking-[.18em] text-zinc-600">VOWLY WORKSPACE</p>
              <p className="mt-1 text-sm font-semibold text-zinc-200">{activeLabel}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-amber/15 bg-amber/[0.06] px-3 py-1.5 text-[11px] font-bold text-amber">
                <Flame size={12} className="mr-1 inline" />{user.currentStreak} day streak
              </span>
              <span className="rounded-full border border-white/[0.08] px-3 py-1.5 font-mono text-[11px] text-lime">
                {user.xp.toLocaleString()} XP
              </span>
              <button
                type="button"
                onClick={() => setNotificationsOpen(true)}
                aria-label="Open notifications"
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

          <footer className="mt-10 border-t border-white/[0.06] pt-4 text-center text-[10px] text-zinc-600">
            VOWLY · Prove Your Word · Built by Koglesh R. Murugan
          </footer>
        </div>
      </div>

      <RightContextPanel
        squad={squad}
        topUsers={topUsers}
      />

      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t border-white/[0.08] bg-[#09090B]/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        {mobileItems.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          if (item.href === "/verify") {
            return (
              <Link key={item.href} href={item.href} className="flex items-center justify-center">
                <span className="flex h-12 w-12 -translate-y-2 items-center justify-center rounded-2xl bg-lime text-ink shadow-[0_0_22px_rgba(163,230,53,.18)] transition active:scale-[.94]">
                  <Camera size={21} strokeWidth={2.5} />
                </span>
              </Link>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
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
              aria-label="Close notifications"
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
              className="fixed bottom-0 right-0 top-0 z-[60] w-full max-w-sm border-l border-white/[0.08] bg-[#111114] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Notifications</h2>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  aria-label="Close notifications"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] text-zinc-400"
                >
                  <X size={17} />
                </button>
              </div>
              <div className="mt-8 rounded-2xl border border-white/[0.07] p-5 text-center">
                <ShieldCheck size={24} className="mx-auto text-lime" />
                <p className="mt-3 text-sm font-semibold">You are up to date</p>
                <p className="mt-1 text-xs leading-5 text-zinc-500">
                  Squad activity and check-in status are shown in your workspace.
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

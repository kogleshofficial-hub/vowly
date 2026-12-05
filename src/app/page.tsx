"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Camera,
  Check,
  Clock3,
  Compass,
  Copy,
  Flame,
  LockKeyhole,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { TactileLink } from "@/components/ui/TactileButton";

function VowlyMark({ size = 38 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="none" aria-hidden="true">
      <path d="M24 3.5 41 10v12.2c0 10.4-6.8 17.5-17 22.3C13.8 39.7 7 32.6 7 22.2V10L24 3.5Z" stroke="#10B981" strokeWidth="2.25" strokeLinejoin="round" />
      <path d="m13.5 24.2 7.1 7.1L35 16.8" stroke="#10B981" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatClock(value: number) {
  const minutes = Math.floor(value / 60).toString().padStart(2, "0");
  const seconds = (value % 60).toString().padStart(2, "0");
  return minutes + ":" + seconds;
}

function TimelineNode({
  day,
  title,
  detail,
}: {
  day: string;
  title: string;
  detail: string;
}) {
  const [active, setActive] = useState(false);
  return (
    <button
      type="button"
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
      onFocus={() => setActive(true)}
      onBlur={() => setActive(false)}
      onClick={() => setActive((value) => !value)}
      aria-pressed={active}
      className="group relative min-w-[150px] flex-1 text-left"
    >
      <span className="relative z-10 flex items-center gap-3">
        <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold transition-all duration-200 " + (active ? "border-emerald-500 bg-emerald-500 text-zinc-950 shadow-[0_0_0_6px_rgba(16,185,129,.10)]" : "border-zinc-300 bg-white text-zinc-500")}>
          {day.slice(0, 2)}
        </span>
        <span>
          <span className={"block font-mono text-[9px] font-bold tracking-[0.12em] " + (active ? "text-emerald-700" : "text-zinc-500")}>{day}</span>
          <span className="mt-1 block text-xs font-semibold text-zinc-900">{title}</span>
        </span>
      </span>
      <span className={"mt-3 block pr-3 text-[10px] leading-5 transition-colors " + (active ? "text-zinc-800" : "text-zinc-500")}>{detail}</span>
    </button>
  );
}

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [clock, setClock] = useState("--:--:--");
  const [checkedIn, setCheckedIn] = useState(false);
  const [inviteMessage, setInviteMessage] = useState("");
  const [buddyPreview, setBuddyPreview] = useState(true);
  const [shieldEnabled, setShieldEnabled] = useState(true);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const destination = authenticated ? "/dashboard" : "/auth";

  useEffect(() => {
    let active = true;
    const updateClock = () => {
      if (!active) return;
      setClock(new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(new Date()));
    };
    const frame = window.requestAnimationFrame(() => {
      if (!active) return;
      setMounted(true);
      updateClock();
    });
    const interval = window.setInterval(updateClock, 1000);
    const db = createClient();
    void db.auth.getUser().then(({ data }) => {
      if (active) setAuthenticated(Boolean(data.user));
    }).catch(() => undefined);
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      if (active) setAuthenticated(Boolean(session?.user));
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.clearInterval(interval);
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!mounted || !timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerSeconds((current) => {
        if (current <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [mounted, timerRunning]);

  function simulateCheckIn() {
    setCheckedIn(true);
  }

  function resetSimulation() {
    setCheckedIn(false);
    setInviteMessage("");
  }

  function showInviteGuidance() {
    setInviteMessage("Private invite links are created inside your squad after sign-in.");
    window.setTimeout(() => setInviteMessage(""), 3600);
  }

  return (
    <main className="vowly-public min-h-screen overflow-hidden bg-[#FAFAFA] text-[#111113]">
      <div className="border-b border-zinc-200/70 bg-white/70 px-4 py-2 text-center">
        <p className="telemetry text-[8px] font-bold tracking-[0.13em] text-zinc-600 sm:text-[9px]">
          <span className="relative mr-2 inline-flex h-2 w-2 align-middle">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          PRIVATE 2 TO 4 PERSON SQUADS · ZERO ADS, ZERO PAYWALLS
        </p>
      </div>

      <header className="hardware-topbar sticky top-0 z-50 border-b border-zinc-200/70 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" aria-label="VOWLY home" className="flex items-center gap-2.5">
            <VowlyMark />
            <span className="font-display text-[19px] font-bold tracking-[-0.04em] text-zinc-950">VOWLY</span>
          </Link>
          <nav aria-label="Main navigation" className="flex items-center gap-1.5 sm:gap-3">
            <Link href="/explore" className="hidden min-h-10 items-center rounded-xl px-3 text-[11px] font-semibold text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 sm:inline-flex">
              Explore Live Vows
            </Link>
            <Link href="/auth" className="inline-flex min-h-10 items-center rounded-xl px-3 text-[11px] font-semibold text-zinc-700 transition hover:text-emerald-700">
              Sign In
            </Link>
            <TactileLink href={destination} className="min-h-10 rounded-xl px-4 py-2 text-[10px] sm:text-[11px]">
              Start a Free Vow <ArrowRight size={14} strokeWidth={1.75} />
            </TactileLink>
          </nav>
        </div>
      </header>

      <div className="relative isolate">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent" />
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
          <section className="grid items-center gap-10 pb-16 pt-12 sm:pb-20 sm:pt-16 lg:min-h-[calc(100svh-8rem)] lg:grid-cols-[0.88fr_1.12fr] lg:gap-12 lg:py-14">
            <div className="relative z-10 max-w-[570px]">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-[9px] font-bold tracking-[0.12em] text-emerald-800">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                PRIVATE 2 TO 4 PERSON SQUADS · ZERO ADS, ZERO PAYWALLS
              </div>
              <h1 className="mt-7 max-w-[660px] font-display text-[clamp(3.2rem,6vw,5.4rem)] font-semibold leading-[1.02] tracking-[-0.055em] text-zinc-950">
                Your habits need a <span className="text-emerald-600">witness.</span>
              </h1>
              <p className="mt-6 max-w-[540px] text-sm leading-7 text-zinc-600 sm:text-base sm:leading-8">
                Keep the promise. Never quit alone. Form a private 2 to 4 person squad, snap live visual proof daily, and protect your personal streak even if a teammate has an off day.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <TactileLink href={destination} className="min-h-[54px] rounded-xl px-7 text-[13px]">
                  Start a Free Vow <ArrowRight size={16} />
                </TactileLink>
                <Link href="/explore" className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-6 text-[13px] font-semibold text-zinc-800 shadow-[0_4px_16px_rgba(0,0,0,.035)] transition hover:border-emerald-300 hover:bg-emerald-50/40">
                  <Compass size={16} strokeWidth={1.75} /> Explore Live Feed
                </Link>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-semibold text-zinc-500">
                <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-emerald-600" /> Zero ads</span>
                <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-emerald-600" /> Zero paywalls</span>
                <span className="inline-flex items-center gap-1.5"><LockKeyhole size={12} className="text-emerald-600" /> Invite-only squads</span>
              </div>
              <div className="mt-8 border-t border-zinc-200 pt-5">
                <p className="max-w-[430px] text-[11px] leading-6 text-zinc-500">
                  Your squad contains only people you invite and who choose to join. Your schedule stays personal.
                </p>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[730px] lg:ml-auto">
              <div aria-hidden="true" className="absolute -inset-8 -z-10 rounded-[44px] bg-[radial-gradient(ellipse_at_50%_42%,rgba(16,185,129,.14),transparent_68%)] blur-2xl" />
              <section aria-label="Interactive VOWLY Live Pact Card simulator" className="hardware-module relative overflow-hidden rounded-[30px] p-4 shadow-[0_30px_80px_rgba(0,0,0,.18)] sm:rounded-[34px] sm:p-5">
                <div aria-hidden="true" className="absolute right-0 top-0 h-48 w-48 rounded-full bg-emerald-400/[0.06] blur-3xl" />
                <div className="relative flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.10] pb-4">
                  <div>
                    <div className="flex items-center gap-2 telemetry text-[8px] font-semibold text-zinc-400 sm:text-[9px]">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      INTERACTIVE PRODUCT SIMULATION
                    </div>
                    <h2 className="mt-2 font-display text-xl font-semibold tracking-[-0.035em] text-white sm:text-2xl">VOWLY Live Pact Card</h2>
                    <p className="mt-1 text-[9px] font-medium tracking-[0.08em] text-zinc-400">
                      MORNING DEEP WORK · DAY {checkedIn ? "15" : "14"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.12] bg-white/[0.05] px-3 py-2 text-right">
                    <p className="telemetry text-[8px] text-zinc-400">{mounted ? "VERIFIED · LIVE" : "--:--:-- · LIVE PROOF WINDOW"}</p>
                    <p className="mt-1 font-mono text-[13px] font-semibold tabular-nums text-white">{mounted ? clock : "--:--:--"}</p>
                  </div>
                </div>

                <div className="relative mt-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="telemetry text-[8px] font-semibold text-zinc-400">FOUR PRIVATE SLOTS</p>
                      <p className="mt-1 text-[11px] font-semibold text-white">A small circle. A steady rhythm.</p>
                    </div>
                    <span className="rounded-full border border-white/[0.12] px-2.5 py-1 telemetry text-[8px] text-zinc-400">DEMO STATE</span>
                  </div>
                  <div className="mt-4 grid grid-cols-4 gap-2.5">
                    <div className="flex min-w-0 flex-col items-center rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.07] px-2 py-3 text-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-300/40 bg-emerald-400/15 font-display text-sm font-bold text-emerald-300">KM</span>
                      <span className="mt-2 text-[10px] font-semibold text-white">Demo member</span>
                      <span className="mt-1 inline-flex items-center gap-1 text-[8px] text-emerald-300"><Check size={10} /> Checked in 06:12</span>
                    </div>
                    <div className="flex min-w-0 flex-col items-center rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] px-2 py-3 text-center">
                      <span className="relative flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/40 bg-amber-400/10 font-display text-sm font-bold text-amber-200">
                        AR
                        <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border-2 border-[#111113] bg-amber-400 animate-pulse" />
                      </span>
                      <span className="mt-2 text-[10px] font-semibold text-white">Demo member</span>
                      <span className="mt-1 text-[8px] text-amber-200">Focus timer active</span>
                    </div>
                    <button type="button" onClick={showInviteGuidance} className="flex min-w-0 flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/[0.025] px-2 py-3 text-zinc-300 transition hover:border-emerald-300/50 hover:bg-emerald-300/[0.06]">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-white/25 text-lg font-light">+</span>
                      <span className="mt-2 text-[10px] font-semibold">+ Invite</span>
                      <span className="mt-1 text-[8px] text-zinc-500">Private slot</span>
                    </button>
                    <button type="button" onClick={showInviteGuidance} className="flex min-w-0 flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/[0.025] px-2 py-3 text-zinc-300 transition hover:border-emerald-300/50 hover:bg-emerald-300/[0.06]">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-white/25 text-lg font-light">+</span>
                      <span className="mt-2 text-[10px] font-semibold">+ Invite</span>
                      <span className="mt-1 text-[8px] text-zinc-500">Private slot</span>
                    </button>
                  </div>
                  <p className="mt-2 text-[8px] text-zinc-500">Illustrative initials and states only. This is not live squad data.</p>
                </div>

                <div className="viewfinder-frame mt-4 rounded-2xl p-4 sm:p-5">
                  <div className="viewfinder-brackets" />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-3">
                      <span className="telemetry text-[8px] font-semibold text-zinc-400">PROOF CAMERA · PREVIEW</span>
                      <span className={"rounded-full px-2.5 py-1 telemetry text-[8px] font-bold " + (checkedIn ? "bg-emerald-400/15 text-emerald-300" : "bg-white/[0.07] text-zinc-400")}>
                        {checkedIn ? "PROOF LOCKED" : "AWAITING CHECK-IN"}
                      </span>
                    </div>
                    <div className="flex min-h-[150px] flex-col items-center justify-center py-5 text-center">
                      <div className={"flex h-14 w-14 items-center justify-center rounded-2xl border " + (checkedIn ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-300" : "border-white/10 bg-white/[0.04] text-zinc-400")}>
                        {checkedIn ? <ShieldCheck size={25} /> : <Camera size={25} />}
                      </div>
                      <p className="mt-3 text-sm font-semibold text-white">{checkedIn ? "PROOF LOCKED · STREAK +1" : "Your work. Your proof."}</p>
                      <p className="mt-1 max-w-sm text-[10px] leading-5 text-zinc-400">
                        {checkedIn ? "The simulator has advanced to Day 15. No real check-in was submitted." : "In the real app, your own camera capture is timestamped and submitted to your private squad."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                      <span className="font-mono text-[9px] tabular-nums text-zinc-500">{mounted ? clock + " LOCAL PREVIEW" : "--:--:-- LOCAL PREVIEW"}</span>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={resetSimulation} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-[10px] font-semibold text-zinc-300 transition hover:bg-white/[0.06]">
                          <RotateCcw size={13} /> Reset
                        </button>
                        <button type="button" onClick={simulateCheckIn} disabled={checkedIn} className="btn-verified min-h-10 rounded-lg px-4 text-[10px] disabled:cursor-default disabled:opacity-55">
                          <Check size={13} /> {checkedIn ? "Proof Simulated" : "Simulate Proof Check-In"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {inviteMessage && (
                  <p role="status" aria-live="polite" className="relative mt-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-2.5 text-[10px] leading-5 text-emerald-200 animate-float-up">
                    <Copy size={12} className="mr-2 inline" />{inviteMessage}
                  </p>
                )}
                <p className="relative mt-3 text-[8px] font-medium tracking-[0.08em] text-zinc-500">SIMULATOR ONLY · NO MEMBERS OR PROOFS ARE CREATED</p>
              </section>
            </div>
          </section>

          <section id="how-it-works" className="pb-16 pt-8 sm:pb-20">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="telemetry text-[9px] font-bold text-emerald-700">THE VOWLY METHOD</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.04em] text-zinc-950 sm:text-4xl">How VOWLY works.</h2>
              </div>
              <p className="max-w-[340px] text-xs leading-6 text-zinc-500">Less noise around your goals. More proof that you showed up.</p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <section className="surface-card md:col-span-7 rounded-[26px] p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <span className="telemetry text-[9px] font-semibold text-zinc-500">01 · PRIVATE BY DESIGN</span>
                  <LockKeyhole size={18} className="text-emerald-600" strokeWidth={1.75} />
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold tracking-[-0.035em] text-zinc-950">Your support stays personal.</h3>
                <p className="mt-2 max-w-[510px] text-xs leading-6 text-zinc-600">A weekly buddy can check in one-to-one. Your off-day is not turned into a squad-wide alert or a public explanation.</p>
                <div className="mt-6 grid gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <div className="flex items-center gap-2 text-emerald-700">
                      <ShieldCheck size={15} />
                      <span className="telemetry text-[8px] font-bold">WEEKLY BUDDY · PRIVATE PREVIEW</span>
                    </div>
                    {buddyPreview ? (
                      <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
                        <p className="text-xs font-semibold text-zinc-900">&quot;You good? No rush, just checking in.&quot;</p>
                        <p className="mt-1 text-[9px] text-zinc-500">A quiet one-to-one prompt.</p>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-zinc-500">Private message preview hidden.</p>
                    )}
                  </div>
                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <span className="text-[10px] font-semibold text-zinc-700">Public Missed-Day Shame Alerts: OFF</span>
                    <button type="button" role="switch" aria-checked={buddyPreview} onClick={() => setBuddyPreview((value) => !value)} className={"relative h-7 w-12 rounded-full border transition " + (buddyPreview ? "border-emerald-600 bg-emerald-500" : "border-zinc-300 bg-zinc-200")}>
                      <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition " + (buddyPreview ? "left-[23px]" : "left-0.5")} />
                    </button>
                    <span className="text-[8px] text-zinc-500">{buddyPreview ? "Support preview visible" : "Support preview hidden"}</span>
                  </div>
                </div>
              </section>

              <section className="surface-card md:col-span-5 rounded-[26px] p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <span className="telemetry text-[9px] font-semibold text-zinc-500">02 · SHOW THE WORK</span>
                  <Clock3 size={18} className="text-emerald-600" strokeWidth={1.75} />
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold tracking-[-0.035em] text-zinc-950">Make room for focus.</h3>
                <p className="mt-2 text-xs leading-6 text-zinc-600">Start a shared timer and give the next block your full attention.</p>
                <div className="hardware-module mt-6 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="telemetry text-[8px] text-zinc-400">FOCUS ROOM · PREVIEW</span>
                    <span className="flex items-center gap-1.5 text-[8px] text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />{timerRunning ? "RUNNING" : "READY"}</span>
                  </div>
                  <p className="mt-4 text-center font-mono text-5xl font-semibold tabular-nums tracking-[-0.05em] text-white">{formatClock(timerSeconds)}</p>
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <button type="button" onClick={() => setTimerRunning((value) => !value)} className="btn-verified min-h-10 min-w-24 rounded-lg px-4 text-[10px]">
                      {timerRunning ? <Pause size={13} /> : <Play size={13} />}
                      {timerRunning ? "Pause" : "Play"}
                    </button>
                    <button type="button" onClick={() => { setTimerRunning(false); setTimerSeconds(25 * 60); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-[10px] font-semibold text-zinc-300 transition hover:bg-white/[0.06]">
                      <RotateCcw size={13} /> Reset
                    </button>
                  </div>
                </div>
              </section>

              <section className="surface-card md:col-span-12 rounded-[26px] p-5 sm:p-7">
                <div className="grid gap-7 lg:grid-cols-[0.7fr_1.3fr] lg:items-center">
                  <div>
                    <div className="flex items-center gap-2 text-emerald-700">
                      <ShieldCheck size={17} />
                      <span className="telemetry text-[9px] font-bold">03 · RETURN STRONGER</span>
                    </div>
                    <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.035em] text-zinc-950">Your streak stays yours.</h3>
                    <p className="mt-2 max-w-md text-xs leading-6 text-zinc-600">One teammate's rest day does not erase your own record. Your own commitment has its own schedule, history and return path.</p>
                    <div className="mt-5 flex items-center gap-3">
                      <button type="button" role="switch" aria-checked={shieldEnabled} onClick={() => setShieldEnabled((value) => !value)} className={"relative h-7 w-12 rounded-full border transition " + (shieldEnabled ? "border-emerald-600 bg-emerald-500" : "border-zinc-300 bg-zinc-200")}>
                        <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition " + (shieldEnabled ? "left-[23px]" : "left-0.5")} />
                      </button>
                      <span className="text-xs font-semibold text-zinc-800">Personal Shield</span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700"><ShieldCheck size={20} /></span>
                        <div>
                          <p className="text-xs font-semibold text-zinc-900">Personal progress</p>
                          <p className="mt-1 telemetry text-[8px] text-zinc-500">{shieldEnabled ? "PROGRESS PROTECTED IN THIS PREVIEW" : "PERSONAL HISTORY REMAINS YOURS"}</p>
                        </div>
                      </div>
                      <p className="font-mono text-lg font-bold tabular-nums text-emerald-700">{shieldEnabled ? "14 DAYS PROTECTED" : "14 DAYS EARNED"}</p>
                    </div>
                    <div className="mt-5 grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1">
                      {Array.from({ length: 72 }, (_, index) => <span key={index} className={"aspect-square rounded-[3px] " + (index < 14 ? "bg-emerald-500" : index % 7 === 0 ? "bg-zinc-300" : "bg-white border border-zinc-200")} />)}
                    </div>
                    <p className="mt-3 text-[9px] leading-5 text-zinc-500">An illustrative history only. VOWLY never publishes private rest or absence reasons.</p>
                  </div>
                </div>
              </section>
            </div>
          </section>

          <section className="mb-14 rounded-[28px] border border-zinc-200/80 bg-white p-5 shadow-[0_20px_50px_rgba(0,0,0,0.05)] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="telemetry text-[9px] font-bold text-emerald-700">THE LONG GAME</p>
                <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.04em] text-zinc-950 sm:text-3xl">A promise becomes a pattern.</h2>
              </div>
              <TactileLink href={destination} className="min-h-11 rounded-xl px-5 text-xs">Start Your Vow <ArrowRight size={14} /></TactileLink>
            </div>
            <div className="relative mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-4">
              <div aria-hidden="true" className="absolute left-5 right-5 top-5 hidden h-px bg-gradient-to-r from-emerald-500/70 via-zinc-200 to-emerald-500/30 sm:block" />
              <TimelineNode day="DAY 01" title="The Pact" detail="Choose one promise and bring your people into the loop." />
              <TimelineNode day="DAY 07" title="First Rhythm" detail="A small routine begins to feel familiar." />
              <TimelineNode day="DAY 30" title="Steady Rhythm" detail="A month of honest returns starts to add up." />
              <TimelineNode day="DAY 90" title="Longer View" detail="Look back at the progress you actually earned." />
            </div>
          </section>

          <footer className="architectural-footer flex flex-col items-center justify-between gap-2 border-t border-zinc-200 py-6 text-center sm:flex-row sm:text-left">
            <span>© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</span>
          </footer>
        </div>
      </div>
    </main>
  );
}

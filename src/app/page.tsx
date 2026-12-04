"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Camera, Check, Compass, Flame, LockKeyhole, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { TactileButton, TactileLink } from "@/components/ui/TactileButton";
import { SpotlightCard } from "@/components/ui/SpotlightCard";

const proofs = [
  {
    name: "Maya",
    habit: "Morning run",
    time: "06:14 AM",
    metric: "5.0 KM",
    image: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=800&q=88",
    portrait: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=85",
    reactions: { fire: 3, witnessed: 2, early: 1 },
  },
  {
    name: "Ethan",
    habit: "Read 20 pages",
    time: "06:42 AM",
    metric: "20 PAGES",
    image: "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=800&q=88",
    portrait: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=85",
    reactions: { fire: 2, witnessed: 3, early: 1 },
  },
  {
    name: "Noah",
    habit: "Practice guitar",
    time: "07:05 AM",
    metric: "30 MIN",
    image: "https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=800&q=88",
    portrait: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=120&q=85",
    reactions: { fire: 3, witnessed: 1, early: 2 },
  },
];

type ReactionKind = "fire" | "witnessed" | "early";
type ReactionCounts = Record<ReactionKind, number>;

function VowlyMark() {
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" fill="none" aria-hidden="true">
      <path d="M24 3.5 41 10v12.2c0 10.4-6.8 17.5-17 22.3C13.8 39.7 7 32.6 7 22.2V10L24 3.5Z" stroke="#BEF264" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="m13.5 24.2 7.1 7.1L35 16.8" stroke="#BEF264" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Portrait({ src, name }: { src: string; name: string }) {
  return (
    <span className="relative block h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white/10 bg-[#0C0C0F]">
      <Image src={src} alt={name + " portrait"} fill unoptimized sizes="32px" className="object-cover" />
    </span>
  );
}

function Brackets() {
  return <span className="viewfinder-brackets" aria-hidden="true" />;
}

function ProofTile({ item, reactions, onReact }: {
  item: (typeof proofs)[number];
  reactions: ReactionCounts;
  onReact: (kind: ReactionKind) => void;
}) {
  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0C0C0F]">
      <div className="viewfinder-frame aspect-[4/5]">
        <Image src={item.image} alt={item.habit + " proof preview"} fill unoptimized sizes="(max-width: 1024px) 30vw, 210px" className="object-cover" />
        <Brackets />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/10" />
        <div className="absolute inset-x-0 bottom-0 z-10 p-2.5 sm:p-3">
          <div className="flex items-center gap-1.5">
            <Portrait src={item.portrait} name={item.name} />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-extrabold text-white">{item.name}</p>
              <p className="truncate text-[8px] text-white/65">{item.habit}</p>
            </div>
          </div>
          <p className="mt-3 font-mono text-[8px] font-bold tracking-[0.08em] text-lime">{item.time} · LIVE PROOF</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-extrabold tabular-nums text-white">{item.metric}</span>
            <span className="text-[7px] font-bold tracking-[0.1em] text-white/65">VERIFIED</span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 p-2 sm:p-2.5">
        <button type="button" onClick={() => onReact("fire")} className="rounded-full border border-white/[0.08] bg-[#141418] px-2 py-1.5 text-[9px] font-bold text-zinc-200 transition hover:border-amber-400/30 hover:text-amber-300">🔥 {reactions.fire}</button>
        <button type="button" onClick={() => onReact("witnessed")} className="rounded-full border border-white/[0.08] bg-[#141418] px-2 py-1.5 text-[9px] font-bold text-zinc-200 transition hover:border-white/20">🫡 {reactions.witnessed}</button>
        <button type="button" onClick={() => onReact("early")} className="rounded-full border border-white/[0.08] bg-[#141418] px-2 py-1.5 text-[9px] font-bold text-zinc-200 transition hover:border-lime/30 hover:text-lime">⚡ {reactions.early}</button>
      </div>
    </article>
  );
}

function Chapter({ number, title, active = false }: { number: string; title: string; active?: boolean }) {
  return (
    <div className="flex min-w-[148px] flex-col gap-2">
      <span className={"h-1 rounded-full " + (active ? "bg-lime shadow-[0_0_14px_rgba(190,242,100,.42)]" : "bg-white/10")} />
      <p className="font-mono text-[9px] font-bold uppercase tracking-[0.13em] text-zinc-500">{number}</p>
      <p className="text-xs font-bold text-zinc-200">{title}</p>
    </div>
  );
}

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);
  const [reactions, setReactions] = useState<ReactionCounts[]>(proofs.map((item) => ({ ...item.reactions })));
  const [toastOpen, setToastOpen] = useState(false);
  const destination = authenticated ? "/dashboard" : "/auth";
  const checkedCount = checkedIn ? 4 : 3;

  useEffect(() => {
    const db = createClient();
    let active = true;
    void db.auth.getUser().then(({ data }) => {
      if (active) setAuthenticated(Boolean(data.user));
    }).catch(() => undefined);
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      if (active) setAuthenticated(Boolean(session?.user));
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  function reactToProof(index: number, kind: ReactionKind) {
    setReactions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [kind]: item[kind] + 1 } : item));
  }

  function completeSimulation() {
    if (checkedIn) return;
    setCheckedIn(true);
    setToastOpen(true);
  }

  function resetSimulation() {
    setCheckedIn(false);
    setToastOpen(false);
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#050507] text-[#F4F4F5]">
      <div className="border-b border-white/[0.05] bg-[#0C0C0F]/80 px-4 py-2 text-center">
        <p className="telemetry text-[8px] font-bold tracking-[0.13em] text-zinc-400 sm:text-[9px]">
          <span className="mr-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 align-middle" />
          LIVE PROOF WINDOW · 4-PERSON SQUAD PROTOCOL · ZERO ADS, ZERO PAYWALLS
        </p>
      </div>

      <header className="hardware-topbar sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#050507]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" aria-label="VOWLY home" className="flex items-center gap-2.5">
            <VowlyMark />
            <span className="font-display text-[19px] font-extrabold tracking-[-0.04em] text-white">VOWLY</span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link href="/explore" className="hidden min-h-10 items-center rounded-xl px-3 text-[11px] font-bold text-zinc-400 transition hover:bg-white/[0.04] hover:text-white sm:inline-flex">Explore Live Vows</Link>
            <Link href="/auth" className="inline-flex min-h-10 items-center rounded-xl px-3 text-[11px] font-bold text-zinc-300 transition hover:text-lime">Sign In</Link>
            <TactileLink href={destination} className="min-h-10 rounded-xl px-4 py-2 text-[10px] sm:text-[11px]">Start a Free Vow <ArrowRight size={13} /></TactileLink>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <section className="grid items-center gap-10 pb-14 pt-12 sm:pb-16 sm:pt-16 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:py-12">
          <div className="relative z-10 max-w-[570px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-lime/20 bg-lime/[0.06] px-3 py-2 text-[9px] font-extrabold tracking-[0.14em] text-lime">
              <span className="h-1.5 w-1.5 rounded-full bg-lime signal-pulse" />
              SMALL SQUAD · REAL FOLLOW-THROUGH
            </div>
            <h1 className="mt-7 max-w-[630px] font-display text-5xl font-extrabold leading-[1.03] tracking-[-0.04em] text-white sm:text-6xl">
              Your habits need a <span className="text-lime">witness.</span>
            </h1>
            <p className="mt-6 max-w-[540px] text-sm leading-7 text-zinc-400 sm:text-base sm:leading-8">
              Keep the promise. Never quit alone. Form a private 2 to 4 person squad, snap live visual proof daily, and protect your personal streak even if a teammate has an off day.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <TactileLink href={destination} className="min-h-[54px] rounded-xl px-7 text-[13px]">Start a Free Vow <ArrowRight size={16} /></TactileLink>
              <Link href="/explore" className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-white/[0.11] bg-[#141418] px-6 text-[13px] font-bold text-zinc-200 shadow-[inset_0_1px_0_rgba(255,255,255,.06)] transition hover:border-white/20 hover:bg-[#19191F]">
                <Compass size={16} /> Explore Live Feed
              </Link>
            </div>
            <p className="mt-5 font-mono text-[10px] font-bold uppercase tracking-[0.11em] text-lime">Zero ads. Zero paywalls. Just proof.</p>
            <div className="mt-9 flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-5">
              <div className="flex -space-x-2">
                {proofs.map((person) => <Portrait key={person.name} src={person.portrait} name={person.name} />)}
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#050507] bg-lime text-[9px] font-black text-[#09090B]">YOU</span>
              </div>
              <p className="text-[10px] leading-5 text-zinc-400">Built for exam grinders, early risers, runners, and people who keep their word.</p>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[720px] lg:ml-auto">
            <div className="absolute -inset-8 rounded-[42px] bg-[radial-gradient(ellipse_at_50%_38%,rgba(190,242,100,.10),transparent_68%)] blur-2xl" />
            <section aria-label="Interactive sample squad simulation" className="surface-card relative overflow-hidden rounded-[30px] border-white/[0.09] bg-[#141418] p-3 shadow-[0_28px_90px_-42px_rgba(0,0,0,.95)] sm:rounded-[34px] sm:p-5">
              <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-lime/[0.04] blur-3xl" />
              <div className="relative flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] pb-4">
                <div>
                  <div className="flex items-center gap-2 telemetry text-[8px] font-bold text-zinc-500 sm:text-[9px]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    SQUAD PROTOCOL · 04 MEMBERS
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.04em] text-white sm:text-[29px]">The 7AM Club</h2>
                  <p className="mt-1 text-[10px] text-zinc-500">Four people. Four promises. One steady rhythm.</p>
                </div>
                <motion.div
                  animate={checkedIn ? { scale: [1, 1.13, 1], rotate: [0, -4, 0] } : { scale: 1 }}
                  transition={{ type: "spring", stiffness: 360, damping: 17 }}
                  className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] px-3.5 py-2.5 text-amber-300"
                >
                  <div className="flex items-center gap-1.5">
                    <Flame size={15} />
                    <span className="font-mono text-[20px] font-extrabold tabular-nums">{checkedIn ? "07" : "06"}</span>
                  </div>
                  <p className="mt-1 font-mono text-[7px] font-bold tracking-[0.15em]">DAY STREAK</p>
                </motion.div>
              </div>

              <div className="relative mt-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold text-zinc-200">Today&apos;s squad proof</p>
                  <p className="mt-1 telemetry text-[8px] text-zinc-500">DAILY CHECK-IN STATUS</p>
                </div>
                <motion.span key={checkedCount} initial={{ scale: 0.72, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 390, damping: 20 }} className="font-mono text-[13px] font-extrabold tabular-nums text-lime">{checkedCount} / 4</motion.span>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {Array.from({ length: 4 }, (_, index) => (
                  <motion.span key={index} initial={false} animate={{ backgroundColor: index < checkedCount ? "#BEF264" : "#303038", scaleY: index < checkedCount && checkedIn ? [1, 1.22, 1] : 1 }} transition={{ type: "spring", stiffness: 380, damping: 20 }} className="h-2 rounded-full" />
                ))}
              </div>

              <div className="relative mt-4 grid grid-cols-3 gap-2 sm:gap-3">
                {proofs.map((item, index) => (
                  <ProofTile key={item.name} item={item} reactions={reactions[index]} onReact={(kind) => reactToProof(index, kind)} />
                ))}
              </div>

              <motion.div layout className={"relative mt-3 overflow-hidden rounded-2xl border border-dashed p-3 transition-colors " + (checkedIn ? "border-emerald-400/35 bg-emerald-400/[0.06]" : "border-lime/30 bg-[#0C0C0F]")}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-xl " + (checkedIn ? "bg-emerald-400/15 text-emerald-300" : "bg-lime/[0.10] text-lime")}>
                      {checkedIn ? <Check size={17} /> : <Camera size={17} />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold text-white">{checkedIn ? "You · VERIFIED" : "You · YOUR TURN"}</p>
                      <p className="mt-0.5 telemetry text-[8px] text-zinc-500">{checkedIn ? "CHECKED IN · JUST NOW" : "RECESSED VIEWFINDER · READY"}</p>
                    </div>
                  </div>
                  {!checkedIn && <TactileButton onClick={completeSimulation} className="min-h-10 rounded-xl px-4 py-2 text-[10px]"><Camera size={13} /> Snap &amp; Check In</TactileButton>}
                  {checkedIn && <span className="rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] px-3 py-2 telemetry text-[8px] font-bold text-emerald-300">WITNESS VERIFIED</span>}
                </div>
                {checkedIn && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-emerald-400/15 pt-3">
                    <p className="text-[10px] font-semibold text-emerald-200">Squad Complete · All 4 witnesses verified.</p>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={resetSimulation} className="text-[9px] font-semibold text-zinc-500 underline-offset-4 hover:text-zinc-200 hover:underline">Reset Demo</button>
                      <Link href={destination} className="inline-flex items-center gap-1 text-[10px] font-extrabold text-lime">Save Your Real Streak <ArrowRight size={12} /></Link>
                    </div>
                  </div>
                )}
              </motion.div>

              <AnimatePresence>
                {toastOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ type: "spring", stiffness: 320, damping: 25 }}
                    className="absolute inset-x-4 top-20 z-20 rounded-2xl border border-lime/25 bg-[#19191F]/95 px-4 py-3 shadow-[0_18px_50px_rgba(0,0,0,.55)] backdrop-blur-xl"
                  >
                    <div className="flex items-center gap-2 text-lime"><ShieldCheck size={15} /><p className="text-xs font-extrabold">Squad Complete · All 4 witnesses verified.</p></div>
                    <p className="mt-1 text-[9px] text-zinc-400">Simulation only. Your real streak starts after sign in.</p>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                <p className="telemetry text-[7px] font-bold text-lime sm:text-[8px]">SIMULATION MODE · LIVE SQUAD PREVIEW</p>
                <p className="max-w-[310px] text-right text-[8px] leading-4 text-zinc-500">RESILIENCE RULE · One person&apos;s bad day never becomes everyone else&apos;s reason to quit.</p>
              </div>
            </section>
          </div>
        </section>

        <section id="how-it-works" className="pb-14 pt-5 sm:pb-20">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="telemetry text-[9px] font-bold text-lime">BUILT FOR FOLLOW-THROUGH</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-4xl">How VOWLY works.</h2>
            </div>
            <p className="max-w-[350px] text-xs leading-6 text-zinc-500">Less noise around your goals. More proof that you showed up.</p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SpotlightCard className="p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] font-bold tracking-[0.16em] text-zinc-500">01 / PRIVATE BY DESIGN</span>
                <LockKeyhole size={17} className="text-lime" />
              </div>
              <h3 className="mt-5 font-display text-xl font-extrabold tracking-[-0.035em] text-white">Small squad. Real people.</h3>
              <p className="mt-2 text-xs leading-6 text-zinc-400">Keep your pact to two to four people. Your check-ins stay inside your circle unless you choose to share.</p>
              <div className="relative mt-6 flex h-28 items-center justify-center">
                <div className="absolute h-24 w-24 rounded-full border border-dashed border-lime/25" />
                <div className="absolute h-16 w-16 rounded-full border border-lime/30" />
                {["M","E","N","Y"].map((initial,index) => <span key={initial} className={"absolute flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#141418] text-[10px] font-black " + ["left-[22%] top-2 bg-[#26362A] text-emerald-200","right-[22%] top-2 bg-[#303044] text-sky-200","left-[22%] bottom-2 bg-[#3A3024] text-amber-200","right-[22%] bottom-2 bg-lime text-[#09090B]"][index]}>{initial}</span>)}
                <span className="z-10 rounded-full border border-lime/25 bg-[#0C0C0F] px-3 py-1.5 telemetry text-[8px] font-bold text-lime">PACT LOCKED</span>
              </div>
              <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#0C0C0F] p-3">
                <div className="flex items-center gap-2 text-lime"><Users size={13} /><span className="telemetry text-[8px] font-bold">WEEKLY BUDDY</span></div>
                <p className="mt-2 text-xs font-semibold text-zinc-200">&quot;You good?&quot;</p>
                <p className="mt-1 text-[10px] text-zinc-500">Private, one-to-one support. No squad-wide missed-day alert.</p>
              </div>
            </SpotlightCard>

            <SpotlightCard className="p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] font-bold tracking-[0.16em] text-zinc-500">02 / SHOW THE WORK</span>
                <Camera size={17} className="text-lime" />
              </div>
              <h3 className="mt-5 font-display text-xl font-extrabold tracking-[-0.035em] text-white">Proof has a timestamp.</h3>
              <p className="mt-2 text-xs leading-6 text-zinc-400">A quick daily capture records the effort. A small timer gives you company at the hardest moment, starting.</p>
              <div className="viewfinder-frame mt-6 aspect-[4/3] rounded-xl">
                <Image src={proofs[0].image} alt="Morning run proof preview" fill unoptimized sizes="300px" className="object-cover" />
                <Brackets />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 to-transparent" />
                <div className="absolute bottom-3 left-3 z-10">
                  <p className="font-mono text-lg font-extrabold tabular-nums text-white">5.0 KM</p>
                  <p className="telemetry text-[8px] text-lime">05:12 AM · VERIFIED LIVE</p>
                </div>
              </div>
              <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-2 text-[9px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> 20:00 START TOGETHER
              </div>
            </SpotlightCard>

            <SpotlightCard className="p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] font-bold tracking-[0.16em] text-zinc-500">03 / RETURN STRONGER</span>
                <ShieldCheck size={17} className="text-lime" />
              </div>
              <h3 className="mt-5 font-display text-xl font-extrabold tracking-[-0.035em] text-white">Your streak stays yours.</h3>
              <p className="mt-2 text-xs leading-6 text-zinc-400">A personal off-day does not erase anyone else&apos;s progress. Return quietly, then continue.</p>
              <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/[0.055] p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/[0.08] text-amber-300"><ShieldCheck size={22} /></span>
                  <div>
                    <p className="text-xs font-extrabold text-white">Personal Shield</p>
                    <p className="mt-1 telemetry text-[8px] text-amber-300">PROGRESS PROTECTED</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1">
                  {Array.from({ length: 90 }, (_,i) => <span key={i} className={"aspect-square rounded-[2px] " + (i % 9 === 0 ? "bg-[#F59E0B]" : i % 5 === 0 ? "bg-lime" : "bg-white/[0.07]")} />)}
                </div>
                <p className="mt-3 text-[9px] text-zinc-500">90-day consistency. Not a perfect-day contest.</p>
              </div>
            </SpotlightCard>
          </div>
        </section>

        <section className="mb-12 rounded-[26px] border border-white/[0.08] bg-[#0C0C0F] p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="telemetry text-[9px] font-bold text-lime">THE LONG GAME</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.04em] text-white">A promise becomes a pattern.</h2>
            </div>
            <TactileLink href={destination} className="min-h-11 rounded-xl px-5 text-xs">Start Your Vow <ArrowRight size={14} /></TactileLink>
          </div>
          <div className="mt-7 flex gap-5 overflow-x-auto pb-2">
            <Chapter number="DAY 01" title="The Pact" active />
            <Chapter number="DAY 07" title="First Rhythm" />
            <Chapter number="DAY 30" title="Identity Shift" />
            <Chapter number="DAY 90" title="Unbreakable" />
          </div>
          <div className="mt-4 hidden h-px bg-gradient-to-r from-lime/60 via-white/10 to-transparent md:block" />
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] py-7 text-center text-[10px] text-zinc-600 sm:flex-row sm:text-left">
          <span>© 2026 VOWLY · Prove Your Word</span>
          <span>Zero ads. Zero paywalls. Just proof.</span>
        </footer>
      </div>
    </main>
  );
}

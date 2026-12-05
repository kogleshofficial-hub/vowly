"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Camera, Compass, LockKeyhole, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { TactileLink } from "@/components/ui/TactileButton";
import { SpotlightCard } from "@/components/ui/SpotlightCard";

function VowlyMark() {
  return (
    <svg viewBox="0 0 48 48" width="38" height="38" fill="none" aria-hidden="true">
      <path d="M24 3.5 41 10v12.2c0 10.4-6.8 17.5-17 22.3C13.8 39.7 7 32.6 7 22.2V10L24 3.5Z" stroke="#BEF264" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="m13.5 24.2 7.1 7.1L35 16.8" stroke="#BEF264" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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
  const destination = authenticated ? "/dashboard" : "/auth";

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

  return (
    <main className="min-h-screen overflow-hidden bg-[#050507] text-[#F4F4F5]">
      <div className="border-b border-white/[0.05] bg-[#0C0C0F]/80 px-4 py-2 text-center">
        <p className="telemetry text-[8px] font-bold tracking-[0.13em] text-zinc-400 sm:text-[9px]">
          <span className="mr-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 align-middle" />
          PRIVATE 2 TO 4 PERSON SQUADS · REAL CHECK-INS ONLY · ZERO ADS, ZERO PAYWALLS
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
              <span className="rounded-full border border-lime/25 bg-lime/[0.07] px-3 py-2 telemetry text-[8px] font-bold text-lime">INVITE ONLY · 2 TO 4 PEOPLE</span>
              <p className="text-[10px] leading-5 text-zinc-400">Your squad contains only the people you invite and who choose to join.</p>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[720px] lg:ml-auto">
            <div className="absolute -inset-8 rounded-[42px] bg-[radial-gradient(ellipse_at_50%_38%,rgba(190,242,100,.10),transparent_68%)] blur-2xl" />
            <section aria-label="VOWLY squad setup preview" className="surface-card relative overflow-hidden rounded-[30px] border-white/[0.09] bg-[#141418] p-4 shadow-[0_28px_90px_-42px_rgba(0,0,0,.95)] sm:rounded-[34px] sm:p-6">
              <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-lime/[0.04] blur-3xl" />
              <div className="relative border-b border-white/[0.07] pb-4">
                <p className="telemetry text-[8px] font-bold tracking-[0.14em] text-lime sm:text-[9px]">PRODUCT PREVIEW · NO LIVE MEMBER DATA</p>
                <h2 className="mt-3 font-display text-2xl font-extrabold tracking-[-0.04em] text-white sm:text-[29px]">Start with people you know.</h2>
                <p className="mt-2 max-w-[440px] text-[11px] leading-5 text-zinc-400">VOWLY does not add strangers, sample accounts, or placeholder activity to your squad. Invite your own people and grow from there.</p>
              </div>

              <div className="relative mt-4 rounded-2xl border border-dashed border-white/[0.14] bg-[#0C0C0F] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-lime/20 bg-lime/[0.08] text-lime"><Users size={20} /></span>
                    <div>
                      <p className="text-[11px] font-extrabold text-white">Your private squad</p>
                      <p className="mt-1 text-[9px] text-zinc-500">Only accepted invitations appear here</p>
                    </div>
                  </div>
                  <span className="rounded-full border border-white/[0.10] px-3 py-1.5 telemetry text-[8px] font-bold text-zinc-400">2 TO 4 PEOPLE</span>
                </div>
                <div className="mt-5 grid grid-cols-4 gap-2">
                  {Array.from({ length: 4 }, (_, index) => (
                    <div key={index} className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-white/[0.12] bg-[#141418]">
                      <span className="h-2 w-2 rounded-full bg-white/15" />
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[9px] leading-5 text-zinc-500">No member cards or check-in history is shown until real people join and share their own activity.</p>
              </div>

              <div className="relative mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/[0.08] bg-[#0C0C0F] p-3">
                  <div className="flex items-center gap-2 text-lime"><Users size={13} /><span className="telemetry text-[8px] font-bold">FRIEND INVITES</span></div>
                  <p className="mt-2 text-[10px] font-bold text-zinc-200">Invite your circle</p>
                  <p className="mt-1 text-[9px] leading-4 text-zinc-500">Share a private link or code.</p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0C0C0F] p-3">
                  <div className="flex items-center gap-2 text-lime"><LockKeyhole size={13} /><span className="telemetry text-[8px] font-bold">PERSONAL COMMITMENTS</span></div>
                  <p className="mt-2 text-[10px] font-bold text-zinc-200">Set your own rhythm</p>
                  <p className="mt-1 text-[9px] leading-4 text-zinc-500">Your schedule and rest days stay yours.</p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0C0C0F] p-3">
                  <div className="flex items-center gap-2 text-lime"><ShieldCheck size={13} /><span className="telemetry text-[8px] font-bold">WEEKLY BUDDY</span></div>
                  <p className="mt-2 text-[10px] font-bold text-zinc-200">Support, privately</p>
                  <p className="mt-1 text-[9px] leading-4 text-zinc-500">A one-to-one check-in, never a public alert.</p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0C0C0F] p-3">
                  <div className="flex items-center gap-2 text-lime"><Camera size={13} /><span className="telemetry text-[8px] font-bold">START TOGETHER</span></div>
                  <p className="mt-2 text-[10px] font-bold text-zinc-200">Begin at the same time</p>
                  <p className="mt-1 text-[9px] leading-4 text-zinc-500">Open a focus room for your squad.</p>
                </div>
              </div>
              <div className="relative mt-4 border-t border-white/[0.07] pt-3">
                <p className="telemetry text-[8px] font-bold text-lime">FRIEND FIRST · NO RANDOM MATCHING</p>
                <p className="mt-1 text-[9px] leading-5 text-zinc-500">This is a feature layout preview, not a live squad or a record of real check-ins.</p>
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
                <span className="z-10 rounded-full border border-lime/25 bg-[#0C0C0F] px-3 py-1.5 telemetry text-[8px] font-bold text-lime">INVITE ONLY</span>
              </div>
              <p className="mt-4 text-[9px] leading-5 text-zinc-500">Your friends join by private link or code. VOWLY never fills empty places with strangers.</p>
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
              <div className="viewfinder-frame mt-6 flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed border-white/[0.14] bg-[#0C0C0F]">
                <div className="text-center">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-lime/20 bg-lime/[0.08] text-lime"><Camera size={25} /></span>
                  <p className="mt-3 text-[10px] font-bold text-zinc-200">Your check-in appears here</p>
                  <p className="mt-1 text-[9px] text-zinc-500">After you capture and submit real proof</p>
                </div>
              </div>
              <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-2 text-[9px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> PRIVATE FOCUS SESSIONS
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
                <p className="mt-3 text-[9px] text-zinc-500">Your own progress stays personal. Rest and missed days are not public badges.</p>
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
            <Chapter number="DAY 30" title="Steady Rhythm" />
            <Chapter number="DAY 90" title="Longer View" />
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

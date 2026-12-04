"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, BookOpen, Check, Compass, Flame, Footprints, LockKeyhole,
  Music2, ShieldCheck, Sparkles, Users, Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const portraits = {
  maya: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=220&q=85",
  ethan: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=220&q=85",
  noah: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=220&q=85",
  you: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=220&q=85",
};
const proofs = {
  run: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=500&q=85",
  reading: "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=500&q=85",
  guitar: "https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=500&q=85",
};

const members = [
  { name: "Maya", habit: "Morning run", done: true, time: "06:14 AM", portrait: portraits.maya, proof: proofs.run, proofLabel: "DAY 06 · 5KM DONE", alt: "Morning running path" },
  { name: "Ethan", habit: "Read 20 pages", done: true, time: "06:42 AM", portrait: portraits.ethan, proof: proofs.reading, proofLabel: "20 PAGES · DONE", alt: "Open book on a desk" },
  { name: "You", habit: "Your daily vow", done: false, time: "", portrait: portraits.you, proof: "", proofLabel: "", alt: "" },
  { name: "Noah", habit: "Practice guitar", done: true, time: "07:05 AM", portrait: portraits.noah, proof: proofs.guitar, proofLabel: "PRACTICE · DONE", alt: "Acoustic guitar" },
];

function VowlyMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M18 2.8 31 8v9.1c0 8.1-5.1 13.1-13 16.1C10.1 30.2 5 25.2 5 17.1V8l13-5.2Z" fill="#D95D39" />
      <path d="m11.7 17.9 4.2 4.1 8.7-9" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Portrait({ src, name, checked }: { src: string; name: string; checked: boolean }) {
  return (
    <div className={"relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#EAE7E0] ring-[3px] ring-offset-2 ring-offset-white " + (checked ? "ring-[#15803D]" : "ring-[#D95D39]")}>
      <Image src={src} alt={name + " portrait"} fill unoptimized sizes="40px" className="object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} />
    </div>
  );
}

function ProofThumbnail({ src, label, alt, onOpen }: { src: string; label: string; alt: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group relative h-[68px] w-[54px] shrink-0 overflow-hidden rounded-xl border border-[#111315]/[0.08] bg-[#F2F0EB] text-left" aria-label={"Open proof preview: " + alt}>
      <Image src={src} alt={alt} fill unoptimized sizes="54px" className="object-cover transition duration-300 group-hover:scale-110" onError={(event) => { event.currentTarget.style.display = "none"; }} />
      <span className="absolute inset-x-0 bottom-0 bg-black/65 px-1 py-1 text-center text-[6px] font-extrabold tracking-[0.04em] text-white">{label}</span>
    </button>
  );
}

function MemberRow({ member, destination, onOpen }: {
  member: (typeof members)[number];
  destination: string;
  onOpen: (src: string, alt: string) => void;
}) {
  return (
    <article className={"flex items-center gap-3 rounded-2xl border p-3 transition-colors " + (member.name === "You" ? "border-[#D95D39]/25 bg-[#FDF3EF]" : "border-[#111315]/[0.07] bg-white hover:border-[#111315]/[0.14]")}>
      <Portrait src={member.portrait} name={member.name} checked={member.done} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[13px] font-extrabold tracking-[-0.02em] text-[#111315]">{member.name}</p>
          {member.name === "You" && <span className="rounded-full bg-[#D95D39]/10 px-2 py-0.5 text-[8px] font-extrabold tracking-[0.07em] text-[#A84123]">YOU</span>}
        </div>
        <p className="mt-0.5 truncate text-[10px] text-[#7E8591]">{member.habit}</p>
        {member.done ? (
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2 py-1 text-[8px] font-extrabold tracking-[0.04em] text-[#15803D]">
            <Check size={10} strokeWidth={2.5} /> CHECKED IN · {member.time}
          </span>
        ) : (
          <span className="mt-2 inline-flex items-center gap-1.5 text-[8px] font-extrabold tracking-[0.08em] text-[#A84123]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D95D39]" /> YOUR TURN
          </span>
        )}
      </div>
      {member.done ? (
        <ProofThumbnail src={member.proof} label={member.proofLabel} alt={member.alt} onOpen={() => onOpen(member.proof, member.alt)} />
      ) : (
        <Link href={destination} className="btn-primary inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[9px] font-extrabold">
          Check In <ArrowRight size={12} />
        </Link>
      )}
    </article>
  );
}

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [activePreview, setActivePreview] = useState<{ src: string; alt: string } | null>(null);
  const destination = authenticated ? "/dashboard" : "/auth";
  const checkInDestination = authenticated ? "/verify" : "/auth";

  useEffect(() => {
    const db = createClient();
    let active = true;
    void db.auth.getUser().then(({ data }) => {
      if (active) setAuthenticated(Boolean(data.user));
    }).catch(() => undefined);
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      setAuthenticated(Boolean(session?.user));
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return (
    <main className="min-h-screen overflow-hidden bg-[#FAF9F6] text-[#111315]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "VOWLY · Prove Your Word",
        url: "https://vowly-ochre.vercel.app",
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        founder: { "@type": "Person", name: "Koglesh R. Murugan" },
        description: "A small-squad habit tracker for daily accountability, proof check-ins, and personal streaks."
      }) }} />

      <header className="sticky top-0 z-40 h-16 border-b border-[#111315]/[0.08] bg-[#FAF9F6]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" aria-label="VOWLY home" className="flex min-w-0 items-center gap-2.5">
            <VowlyMark />
            <span className="font-display text-[19px] font-extrabold tracking-[-0.055em]">VOWLY</span>
            <span className="ml-2 hidden rounded-full border border-[#111315]/[0.09] bg-white/70 px-3 py-1.5 text-[8px] font-extrabold tracking-[0.13em] text-[#4E545F] md:inline-flex">SMALL SQUAD · REAL FOLLOW-THROUGH</span>
          </Link>
          <nav className="flex shrink-0 items-center gap-1 sm:gap-3">
            <Link href="/explore" className="hidden min-h-10 items-center rounded-xl px-3 text-[11px] font-bold text-[#4E545F] transition hover:bg-white hover:text-[#111315] sm:inline-flex">Explore Live Vows</Link>
            <Link href={destination} className="inline-flex min-h-10 items-center rounded-xl px-3 text-[11px] font-bold text-[#4E545F] transition hover:bg-white hover:text-[#111315]">{authenticated ? "Open VOWLY" : "Sign In"}</Link>
            <Link href={destination} className="btn-primary inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-[11px] font-extrabold">Start a Vow <ArrowRight size={14} /></Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <section className="grid items-center gap-11 pb-16 pt-12 sm:pb-20 sm:pt-16 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[0.92fr_1.08fr] lg:gap-14 lg:py-14">
          <div className="relative z-10 max-w-[570px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D95D39]/20 bg-[#D95D39]/[0.06] px-3 py-2 text-[9px] font-extrabold tracking-[0.12em] text-[#A84123]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D95D39]" /> SMALL SQUAD · REAL FOLLOW-THROUGH
            </div>
            <h1 className="mt-7 max-w-[620px] font-display text-5xl font-extrabold leading-[1.05] tracking-[-0.045em] text-[#111315] sm:text-6xl">
              Your habits need a <span className="text-[#D95D39]">witness.</span>
            </h1>
            <p className="mt-6 max-w-[550px] text-[15px] leading-7 text-[#4E545F] sm:text-[17px] sm:leading-8">
              Keep the promise. Never quit alone. Form a private 2 to 4 person squad, snap live visual proof daily, and protect your personal streak even if a teammate has an off day.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={destination} className="btn-primary inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl px-7 text-[13px] font-extrabold">Start a Free Vow <ArrowRight size={16} /></Link>
              <Link href="/explore" className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-[#111315]/[0.12] bg-white px-6 text-[13px] font-bold text-[#111315] shadow-[0_1px_2px_rgba(17,19,21,0.04)] transition hover:border-[#D95D39]/40 hover:bg-[#FDF9F6]">
                <Compass size={16} /> Explore Live Feed
              </Link>
            </div>
            <div className="mt-9 flex items-center gap-4 border-t border-[#111315]/[0.09] pt-5">
              <div className="flex shrink-0 -space-x-2.5">
                {[portraits.maya, portraits.ethan, portraits.noah, portraits.you].map((src) => (
                  <span key={src} className="relative h-9 w-9 overflow-hidden rounded-full border-[3px] border-[#FAF9F6] bg-[#EAE7E0]">
                    <Image src={src} alt="" fill unoptimized sizes="36px" className="object-cover" />
                  </span>
                ))}
              </div>
              <p className="max-w-[390px] text-[10px] font-medium leading-5 text-[#4E545F] sm:text-[11px]">
                For 5AM risers, exam grinders, runners, and daily builders <span className="text-[#A84123]">·</span> Free to use
                <span className="mt-0.5 block text-[8px] font-semibold tracking-[0.07em] text-[#7E8591]">ILLUSTRATIVE MEMBER PROFILES</span>
              </p>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[690px] lg:ml-auto">
            <div className="absolute -inset-8 rounded-[42px] bg-[radial-gradient(ellipse_at_50%_35%,rgba(217,93,57,0.12),transparent_68%)] blur-2xl" />
            <section aria-label="Illustrative squad product preview" className="surface-card relative overflow-hidden rounded-[30px] p-4 sm:rounded-[34px] sm:p-6">
              <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-[#D95D39]/[0.045] blur-3xl" />
              <div className="relative flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[8px] font-extrabold tracking-[0.16em] text-[#7E8591]"><span className="h-1.5 w-1.5 rounded-full bg-[#D95D39]" /> PRODUCT PREVIEW · SAMPLE SQUAD</div>
                  <h2 className="mt-2 font-display text-[25px] font-extrabold tracking-[-0.05em] sm:text-[29px]">The 7AM Club</h2>
                  <p className="mt-1 text-[11px] text-[#4E545F]">Four people, four promises, one steady rhythm.</p>
                </div>
                <div className="rounded-2xl border border-[#D95D39]/20 bg-[#D95D39]/[0.06] px-3.5 py-2.5 text-[#A84123]">
                  <div className="flex items-center gap-1.5"><Flame size={16} /><span className="font-mono text-[19px] font-extrabold tabular-nums">06</span></div>
                  <p className="mt-1 text-[8px] font-extrabold tracking-[0.12em]">DAY STREAK</p>
                </div>
              </div>
              <div className="relative mt-5 flex items-end justify-between border-t border-[#111315]/[0.08] pt-4">
                <div><p className="text-[11px] font-extrabold text-[#111315]">Today&apos;s squad progress</p><p className="mt-1 text-[9px] text-[#7E8591]">Three members have checked in</p></div>
                <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#15803D]">3 / 4</span>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-1.5" aria-label="Three of four sample members checked in">
                {[0, 1, 2, 3].map((part) => <span key={part} className={"h-[7px] rounded-full " + (part < 3 ? "bg-[#15803D]" : "bg-[#EAE7E0]")} />)}
              </div>
              <div className="relative mt-4 space-y-2">
                {members.map((member) => <MemberRow key={member.name} member={member} destination={checkInDestination} onOpen={(src, alt) => setActivePreview({ src, alt })} />)}
              </div>
              <div className="relative mt-4 flex items-start gap-2.5 rounded-2xl border border-[#111315]/[0.06] bg-[#F2F0EB] px-3.5 py-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#A84123]"><LockKeyhole size={14} /></span>
                <div><p className="text-[9px] font-extrabold tracking-[0.08em] text-[#A84123]">RESILIENCE RULE</p><p className="mt-1 text-[10px] leading-5 text-[#4E545F]">One person&apos;s bad day never becomes everyone else&apos;s reason to quit.</p></div>
              </div>
              <p className="relative mt-3 text-center text-[8px] font-semibold tracking-[0.08em] text-[#7E8591]">ILLUSTRATIVE UI · NOT LIVE MEMBER ACTIVITY</p>
            </section>
            <div className="absolute -bottom-4 -left-3 hidden items-center gap-2 rounded-xl border border-[#111315]/[0.08] bg-white px-4 py-3 shadow-[0_8px_24px_-12px_rgba(17,19,21,0.18)] sm:flex lg:-left-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D]"><ShieldCheck size={16} /></span>
              <span><span className="block text-[11px] font-extrabold">Proof by choice</span><span className="mt-0.5 block text-[9px] text-[#7E8591]">Private by default</span></span>
            </div>
          </div>
        </section>

        <section className="border-t border-[#111315]/[0.09] py-14 sm:py-20">
          <div className="max-w-[650px]">
            <p className="text-[9px] font-extrabold tracking-[0.16em] text-[#A84123]">A SIMPLE SYSTEM THAT ADDS UP</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.05em] sm:text-[42px]">How VOWLY works.</h2>
            <p className="mt-3 text-[13px] leading-7 text-[#4E545F]">Make a promise, show the work, and return when a day does not go to plan.</p>
          </div>
          <div className="mt-9 grid gap-4 lg:grid-cols-3">
            <article className="surface-card surface-card-hover overflow-hidden rounded-[24px] p-5">
              <div className="flex items-center justify-between"><span className="rounded-full bg-[#F2F0EB] px-2.5 py-1 text-[8px] font-extrabold tracking-[0.12em] text-[#7E8591]">01 · PRIVATE BY DESIGN</span><Users size={17} className="text-[#D95D39]" /></div>
              <div className="mt-5 rounded-2xl border border-[#111315]/[0.07] bg-[#F7F6F2] p-3">
                <div className="flex items-center justify-between">
                  <div className="flex -space-x-2">
                    {[portraits.maya, portraits.ethan, portraits.noah].map((src) => <span key={src} className="relative h-8 w-8 overflow-hidden rounded-full border-2 border-white bg-[#EAE7E0]"><Image src={src} alt="" fill unoptimized sizes="32px" className="object-cover" /></span>)}
                  </div>
                  <span className="rounded-full bg-[#DCFCE7] px-2 py-1 text-[7px] font-extrabold text-[#15803D]">PRIVATE</span>
                </div>
                <p className="mt-4 text-[12px] font-extrabold">4-Person Private Squad</p>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-white px-3 py-2.5"><span className="text-[9px] font-semibold text-[#4E545F]">Squad pact</span><span className="inline-flex items-center gap-1 text-[8px] font-extrabold text-[#15803D]"><Check size={11} /> Pact Signed</span></div>
                <div className="mt-2 flex gap-1"><span className="h-1.5 flex-1 rounded-full bg-[#D95D39]" /><span className="h-1.5 flex-1 rounded-full bg-[#D95D39]" /><span className="h-1.5 flex-1 rounded-full bg-[#D95D39]" /><span className="h-1.5 flex-1 rounded-full bg-[#EAE7E0]" /></div>
              </div>
              <h3 className="mt-5 text-[15px] font-extrabold tracking-[-0.025em]">Bring your people.</h3>
              <p className="mt-2 text-[11px] leading-6 text-[#4E545F]">Create a private squad, agree on a shared pact, and make the commitment clear.</p>
            </article>

            <article className="surface-card surface-card-hover overflow-hidden rounded-[24px] p-5">
              <div className="flex items-center justify-between"><span className="rounded-full bg-[#F2F0EB] px-2.5 py-1 text-[8px] font-extrabold tracking-[0.12em] text-[#7E8591]">02 · SHOW THE WORK</span><ShieldCheck size={17} className="text-[#D95D39]" /></div>
              <div className="relative mt-5 h-[154px] overflow-hidden rounded-2xl bg-[#33483E]">
                <Image src={proofs.run} alt="Running trail proof preview" fill unoptimized sizes="600px" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-black/10" />
                <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-2.5 py-1.5 text-[8px] font-extrabold text-white backdrop-blur-md"><span className="h-1.5 w-1.5 rounded-full bg-[#6EE7A0]" /> LIVE CAPTURE PREVIEW</div>
                <div className="absolute inset-x-3 bottom-3 flex items-end justify-between">
                  <div><p className="text-[8px] font-extrabold tracking-[0.12em] text-white/80">MORNING MILES</p><p className="mt-1 font-display text-[22px] font-extrabold tracking-[-0.04em] text-white">5.0 KM</p></div>
                  <span className="rounded-lg bg-white/90 px-2.5 py-1.5 font-mono text-[8px] font-extrabold text-[#111315]">05:12 AM</span>
                </div>
              </div>
              <h3 className="mt-5 text-[15px] font-extrabold tracking-[-0.025em]">Make effort visible.</h3>
              <p className="mt-2 text-[11px] leading-6 text-[#4E545F]">Capture a daily visual check-in and keep the proof in the context of your vow.</p>
            </article>

            <article className="surface-card surface-card-hover overflow-hidden rounded-[24px] p-5">
              <div className="flex items-center justify-between"><span className="rounded-full bg-[#F2F0EB] px-2.5 py-1 text-[8px] font-extrabold tracking-[0.12em] text-[#7E8591]">03 · RETURN STRONGER</span><Flame size={17} className="text-[#B45309]" /></div>
              <div className="mt-5 rounded-2xl border border-[#111315]/[0.07] bg-[#F7F6F2] p-3">
                <div className="flex items-center justify-between"><div><p className="text-[9px] font-extrabold text-[#111315]">90-DAY CONSISTENCY</p><p className="mt-1 text-[8px] text-[#7E8591]">A record of showing up</p></div><span className="rounded-lg bg-[#FEF3C7] px-2 py-1.5 font-mono text-[8px] font-extrabold text-[#B45309]">+25 XP</span></div>
                <div className="mt-3 grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1">
                  {Array.from({ length: 65 }, (_, index) => <span key={index} className={"aspect-square rounded-[3px] " + ([2, 7, 12, 18, 23, 29, 34, 39, 45, 51, 56, 61].includes(index) ? "bg-[#D95D39]" : index % 9 === 0 ? "bg-[#EAE7E0]" : "bg-[#D6D2C9]")} />)}
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FEF3C7] px-3 py-2 text-[8px] font-extrabold text-[#92400E]"><Sparkles size={12} /> COMEBACK CHECK-IN · PERSONAL STREAK PROTECTED</div>
              </div>
              <h3 className="mt-5 text-[15px] font-extrabold tracking-[-0.025em]">A missed day is not the end.</h3>
              <p className="mt-2 text-[11px] leading-6 text-[#4E545F]">Come back, record the next check-in, and keep your personal progress separate from everyone else.</p>
            </article>
          </div>
        </section>

        <section className="mb-10 overflow-hidden rounded-[28px] bg-[#171A1C] px-6 py-9 text-white sm:px-10 sm:py-12">
          <div className="grid items-center gap-6 sm:grid-cols-[1fr_auto]">
            <div><p className="text-[8px] font-extrabold tracking-[0.17em] text-[#F2A48C]">KEEP IT SMALL. KEEP IT REAL.</p><h2 className="mt-3 max-w-[560px] font-display text-2xl font-extrabold tracking-[-0.045em] sm:text-3xl">Keep the promise. Never quit alone.</h2><p className="mt-2 max-w-[520px] text-[11px] leading-6 text-white/65">A free space to make a daily commitment and let a few people witness the effort.</p></div>
            <Link href={destination} className="btn-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-[11px] font-extrabold">Start a Free Vow <ArrowRight size={15} /></Link>
          </div>
        </section>

        <footer className="flex flex-col items-center justify-between gap-2 border-t border-[#111315]/[0.09] py-7 text-center text-[10px] text-[#7E8591] sm:flex-row sm:text-left">
          <span>© 2026 VOWLY · Prove Your Word</span>
          <span>Keep the promise. Never quit alone.</span>
        </footer>
      </div>

      {activePreview && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#111315]/80 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Proof image preview" onClick={() => setActivePreview(null)}>
          <div className="relative aspect-[4/5] max-h-[85vh] w-full max-w-[420px] overflow-hidden rounded-3xl bg-[#F2F0EB] shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <Image src={activePreview.src} alt={activePreview.alt} fill unoptimized sizes="420px" className="object-cover" />
            <button type="button" onClick={() => setActivePreview(null)} className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-2 text-[10px] font-bold text-white">Close preview</button>
          </div>
        </div>
      )}
    </main>
  );
}

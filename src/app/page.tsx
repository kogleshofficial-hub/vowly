"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Flame,
  Footprints,
  LockKeyhole,
  Music2,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const members = [
  { name: "Maya", habit: "Morning run", done: true, tones: ["#D7A58D", "#6A4437", "#F0D1B8"], Icon: Footprints },
  { name: "Ethan", habit: "Read 20 pages", done: true, tones: ["#B8C2D2", "#38495D", "#DCE4EF"], Icon: BookOpen },
  { name: "You", habit: "Your daily vow", done: false, tones: ["#E8B88C", "#824B35", "#F1D3B6"], Icon: Sparkles },
  { name: "Noah", habit: "Practice guitar", done: true, tones: ["#C8B49D", "#515044", "#E4D5C3"], Icon: Music2 },
];

const values = [
  {
    Icon: Users,
    title: "A squad that gets it",
    description: "Keep the circle small. Two to four people can notice the effort, not just the outcome.",
    number: "01",
  },
  {
    Icon: ShieldCheck,
    title: "Respectful accountability",
    description: "Proof is shared by choice. A teammate's difficult day never erases your personal streak.",
    number: "02",
  },
  {
    Icon: Zap,
    title: "Progress you can feel",
    description: "See the quiet work add up through daily check-ins, streaks and a record you can revisit.",
    number: "03",
  },
];

function Portrait({ member }: { member: (typeof members)[number] }) {
  return (
    <div className={"relative h-12 w-12 shrink-0 overflow-hidden rounded-full ring-[3px] " + (member.done ? "ring-[#15803D]" : "ring-[#D95D39]")}>
      <div className="absolute inset-0" style={{ background: "linear-gradient(145deg, " + member.tones[0] + ", " + member.tones[1] + ")" }} />
      <div className="absolute left-1/2 top-[8px] h-[17px] w-[17px] -translate-x-1/2 rounded-full" style={{ backgroundColor: member.tones[2] }} />
      <div className="absolute -bottom-[10px] left-1/2 h-[29px] w-[34px] -translate-x-1/2 rounded-t-[55%]" style={{ backgroundColor: member.tones[1] }} />
      <span className="sr-only">Illustrated avatar for {member.name}</span>
    </div>
  );
}

function ProofPreview({ member }: { member: (typeof members)[number] }) {
  const Icon = member.Icon;
  return (
    <div className="relative flex h-10 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#111315]/[0.06]" style={{ background: "linear-gradient(145deg, " + member.tones[1] + ", " + member.tones[0] + ")" }}>
      <Icon size={16} className="relative z-10 text-white" strokeWidth={1.75} />
      <span className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-white/80" />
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
      setAuthenticated(Boolean(session?.user));
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "VOWLY · Prove Your Word",
            url: "https://vowly-ochre.vercel.app",
            applicationCategory: "LifestyleApplication",
            operatingSystem: "Web",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            founder: { "@type": "Person", name: "Koglesh R. Murugan" },
            description: "A small-squad habit tracker for daily accountability, proof check-ins, and personal streaks."
          })
        }}
      />
      <header className="sticky top-0 z-40 h-16 border-b border-[#111315]/[0.08] bg-[#FAF9F6]/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="VOWLY home" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D39] text-white">
              <ShieldCheck size={22} strokeWidth={1.75} />
            </span>
            <span className="text-lg font-extrabold tracking-[-0.04em]">VOWLY</span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link href="/explore" className="hidden min-h-10 items-center px-2 text-xs font-semibold text-[#525866] transition hover:text-[#D95D39] sm:inline-flex">Explore Live Vows</Link>
            <Link href={destination} className="inline-flex min-h-10 items-center rounded-xl px-3 text-xs font-semibold text-[#525866] transition hover:text-[#111315]">
              {authenticated ? "Open VOWLY" : "Sign In"}
            </Link>
            <Link href={destination} className="btn-primary inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold">
              Start a Vow <ArrowRight size={14} />
            </Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <section className="grid items-center gap-12 pb-16 pt-12 sm:pb-20 sm:pt-16 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 lg:py-16">
          <div className="max-w-[560px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D95D39]/20 bg-[#D95D39]/[0.06] px-3 py-2 text-[10px] font-bold tracking-[0.08em] text-[#A84123]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D95D39]" />
              SMALL SQUAD · REAL FOLLOW-THROUGH
            </div>
            <h1 className="mt-7 max-w-[620px] font-display text-[clamp(3.25rem,7.3vw,6.1rem)] font-extrabold leading-[0.98] tracking-[-0.07em]">
              Your habits need a <span className="text-[#D95D39]">witness.</span>
            </h1>
            <p className="mt-6 max-w-[540px] text-base leading-7 text-[#525866] sm:text-lg sm:leading-8">
              Make a daily vow with 2 to 4 people. Snap live visual proof, build your streak together, and keep your progress yours.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={destination} className="btn-primary inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl px-7 text-sm font-bold">
                Start a Vow <ArrowRight size={17} />
              </Link>
              <Link href="/explore" className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-[#111315]/[0.12] bg-white px-6 text-sm font-semibold text-[#111315] transition hover:border-[#D95D39]/40 hover:text-[#D95D39]">
                <Compass size={16} /> Explore Live Feed
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-[#111315]/[0.08] pt-5 text-[11px] font-medium text-[#525866] sm:gap-x-6">
              <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#15803D]" /> 2 to 4 person squads</span>
              <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#15803D]" /> Live camera proof</span>
              <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#15803D]" /> Personal streaks never erased</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[620px] lg:ml-auto">
            <div className="absolute -inset-5 rounded-[34px] bg-[#D95D39]/[0.055] blur-2xl" />
            <section aria-label="Illustrative squad preview" className="surface-card relative rounded-[28px] p-4 sm:rounded-[32px] sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-[9px] font-bold tracking-[0.14em] text-[#868C98]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#D95D39]" />
                    SQUAD PREVIEW
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.04em] sm:text-[28px]">The 7AM Club</h2>
                  <p className="mt-1 text-xs text-[#525866]">Four people, four promises, one steady rhythm.</p>
                </div>
                <div className="rounded-xl border border-[#D95D39]/20 bg-[#D95D39]/[0.06] px-3 py-2.5 text-[#D95D39]">
                  <div className="flex items-center gap-1.5"><Flame size={16} /><span className="font-mono text-lg font-bold tabular-nums">06</span></div>
                  <p className="mt-1 text-[9px] font-bold tracking-[0.1em]">DAY STREAK</p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#111315]/[0.08] pt-4">
                <div>
                  <p className="text-xs font-semibold text-[#111315]">Today&apos;s squad progress</p>
                  <p className="mt-1 text-[10px] text-[#868C98]">3 of 4 checked in</p>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums text-[#15803D]">3/4</span>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-1.5" aria-label="Three of four members checked in">
                {[0, 1, 2, 3].map((part) => (
                  <span key={part} className={"h-2 rounded-full " + (part < 3 ? "bg-[#15803D]" : "bg-[#F3F2EE]")} />
                ))}
              </div>

              <div className="mt-5 space-y-2">
                {members.map((member) => (
                  <article key={member.name} className={"flex flex-wrap items-center gap-3 rounded-2xl border p-3 " + (member.name === "You" ? "border-[#D95D39]/25 bg-[#D95D39]/[0.045]" : "border-[#111315]/[0.06] bg-white")}>
                    <Portrait member={member} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{member.name}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[#868C98]">{member.habit}</p>
                    </div>
                    {member.done ? (
                      <>
                        <ProofPreview member={member} />
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-1 text-[8px] font-bold tracking-[0.04em] text-[#15803D]">
                          <Check size={10} /> CHECKED IN
                        </span>
                      </>
                    ) : (
                      <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
                        <span className="rounded-full bg-[#D95D39]/[0.08] px-2 py-1 text-[8px] font-bold tracking-[0.04em] text-[#A84123]">YOUR TURN</span>
                        <Link href={destination} className="btn-primary inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[10px] font-bold">
                          Check In Now <ArrowRight size={12} />
                        </Link>
                      </div>
                    )}
                  </article>
                ))}
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#F3F2EE] px-3 py-3 text-[10px] leading-5 text-[#525866]">
                <LockKeyhole size={14} className="shrink-0 text-[#D95D39]" />
                One person&apos;s bad day never becomes everyone else&apos;s reason to quit.
              </div>
            </section>
            <div className="absolute -bottom-4 -left-3 hidden items-center gap-2 rounded-xl border border-[#111315]/[0.08] bg-white px-4 py-3 shadow-sm sm:flex lg:-left-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D]"><ShieldCheck size={16} /></span>
              <span><span className="block text-xs font-bold">Proof by choice</span><span className="mt-0.5 block text-[10px] text-[#868C98]">Private by default</span></span>
            </div>
          </div>
        </section>

        <section className="border-t border-[#111315]/[0.08] py-14 sm:py-20">
          <div className="max-w-[620px]">
            <p className="text-[10px] font-bold tracking-[0.14em] text-[#D95D39]">BUILT FOR THE DAYS THAT COUNT</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl">Make showing up a shared habit.</h2>
            <p className="mt-3 text-sm leading-7 text-[#525866]">A simple structure for people who want to keep promises to themselves, with a little support from others.</p>
          </div>
          <div className="mt-8 grid gap-3 sm:mt-10 sm:grid-cols-3">
            {values.map(({ Icon, title, description, number }) => (
              <article key={title} className="surface-card surface-card-hover rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D95D39]/[0.08] text-[#D95D39]"><Icon size={19} /></span>
                  <span className="font-mono text-[10px] text-[#868C98]">{number}</span>
                </div>
                <h3 className="mt-5 text-base font-bold">{title}</h3>
                <p className="mt-2 text-xs leading-6 text-[#525866]">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-col items-center justify-between gap-2 border-t border-[#111315]/[0.08] py-7 text-center text-[10px] text-[#868C98] sm:flex-row sm:text-left">
          <span>VOWLY · Prove Your Word</span>
          <span>© 2026 VOWLY · Prove Your Word</span>
        </footer>
      </div>
    </main>
  );
}

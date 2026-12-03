import Link from "next/link";
import { ArrowUpRight, Flame, Shield, Users, Zap, Check, LockKeyhole, Sparkles } from "lucide-react";

const members = [
  { name: "Maya", initials: "M", done: true, habit: "Morning run" },
  { name: "Ethan", initials: "E", done: true, habit: "Read 20 pages" },
  { name: "You", initials: "Y", done: false, habit: "Your daily vow" },
  { name: "Noah", initials: "N", done: true, habit: "Practice guitar" },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-ink">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[620px] bg-[radial-gradient(ellipse_at_top,rgba(163,230,53,0.10),transparent_62%)]" />
      <div className="relative mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-14 xl:px-20">
        <header className="flex items-center justify-between border-b border-white/[0.07] py-5 sm:py-6">
          <Link href="/" className="text-xl font-black tracking-[.2em] sm:text-2xl">VOWLY<span className="text-lime">.</span></Link>
          <div className="flex items-center gap-3 sm:gap-5">
            <span className="hidden text-sm text-zinc-500 sm:inline">A better way to show up.</span>
            <span className="rounded-full border border-zinc-700/80 bg-zinc-900/60 px-3 py-1.5 text-[10px] font-bold tracking-[.16em] text-zinc-400 sm:px-4 sm:text-xs">BETA · FREE</span>
            <Link href="/auth" className="hidden rounded-full border border-zinc-700 px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:border-lime/60 hover:text-lime sm:inline-flex">Sign in</Link>
          </div>
        </header>

        <section className="grid items-center gap-12 pb-16 pt-14 sm:pt-20 lg:min-h-[680px] lg:grid-cols-[1.02fr_.98fr] lg:gap-16 lg:py-20 xl:gap-24">
          <div className="relative z-10 max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-lime/20 bg-lime/[0.06] px-3.5 py-2 text-[10px] font-bold tracking-[.16em] text-lime sm:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-lime shadow-[0_0_12px_#A3E635]" />
              SMALL SQUAD. REAL FOLLOW-THROUGH.
            </div>
            <h1 className="max-w-[760px] text-[clamp(3.25rem,7.4vw,6.9rem)] font-black leading-[.96] tracking-[-.075em]">
              Your habits need a <span className="text-lime">witness.</span>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-7 text-zinc-400 sm:text-lg sm:leading-8 lg:mt-8">
              Make a daily vow with 2–4 people. Show up, check in, and build consistency together. No money. No shame. Just follow-through.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:items-center">
              <Link href="/auth" className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-lime px-7 py-4 text-base font-extrabold text-ink shadow-[0_12px_45px_rgba(163,230,53,.15)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_55px_rgba(163,230,53,.24)] active:scale-[.98]">
                Start Free Vow <ArrowUpRight size={19} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
              <span className="flex items-center justify-center gap-2 py-2 text-xs text-zinc-500 sm:justify-start sm:px-2 sm:text-sm"><LockKeyhole size={14}/> Free to use. No payments or stakes.</span>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/[0.08] pt-6 text-xs text-zinc-500 sm:mt-12 sm:text-sm">
              <span className="flex items-center gap-2"><Check size={15} className="text-lime"/> 2–4 person squads</span>
              <span className="flex items-center gap-2"><Check size={15} className="text-lime"/> Daily check-ins</span>
              <span className="flex items-center gap-2"><Check size={15} className="text-lime"/> Progress that stays yours</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[590px] lg:ml-auto lg:max-w-none">
            <div className="absolute -inset-8 rounded-[3rem] bg-lime/[0.045] blur-3xl" />
            <div className="panel relative rounded-[28px] p-5 shadow-[0_30px_100px_rgba(0,0,0,.42)] sm:rounded-[32px] sm:p-7 lg:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold tracking-[.2em] text-zinc-500 sm:text-xs">LIVE SQUAD PREVIEW</p>
                  <h2 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">The 7AM Club</h2>
                  <p className="mt-1 text-xs text-zinc-500 sm:text-sm">Showing up, one day at a time.</p>
                </div>
                <div className="rounded-2xl border border-amber/20 bg-amber/[0.08] px-3 py-2.5 text-amber sm:px-4">
                  <div className="flex items-center gap-2"><Flame size={17}/><span className="font-mono text-lg font-bold sm:text-xl">06</span></div>
                  <p className="mt-1 text-[9px] font-bold tracking-wider text-amber/70">DAY STREAK</p>
                </div>
              </div>

              <div className="mt-7 grid grid-cols-2 gap-3 sm:mt-8 sm:grid-cols-4 sm:gap-2">
                {members.map((member) => (
                  <div key={member.name} className="rounded-2xl border border-white/[0.06] bg-black/20 px-3 py-4 text-center sm:px-2 sm:py-5">
                    <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border text-base font-black sm:h-14 sm:w-14 sm:text-lg ${member.done ? "border-lime/30 bg-lime/[0.09] text-lime" : "border-amber/30 bg-amber/[0.08] text-amber"}`}>{member.initials}</div>
                    <p className="mt-3 text-sm font-bold">{member.name}</p>
                    <p className="mt-1 min-h-8 text-[10px] leading-4 text-zinc-500">{member.habit}</p>
                    <span className={`mt-2 inline-flex items-center gap-1 text-[9px] font-extrabold tracking-wide ${member.done ? "text-lime" : "text-amber"}`}>
                      {member.done ? <><Check size={11}/> CHECKED IN</> : <><Sparkles size={11}/> YOUR TURN</>}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-2xl border border-white/[0.06] bg-black/25 p-4 sm:mt-6 sm:p-5">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-zinc-400">Today's squad check-ins</span>
                  <span className="font-mono font-bold text-lime">3 <span className="text-zinc-600">/ 4</span></span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800"><div className="h-full w-3/4 rounded-full bg-lime shadow-[0_0_14px_rgba(163,230,53,.35)]"/></div>
                <div className="mt-4 flex items-center justify-between gap-3 text-[10px] text-zinc-500 sm:text-xs">
                  <span className="flex items-center gap-1.5"><Shield size={13} className="text-lime"/> Squad progress</span>
                  <span>One check-in at a time</span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-zinc-500 sm:text-xs"><LockKeyhole size={13}/> Your personal progress is never erased by someone else's miss.</div>
            </div>
            <div className="absolute -bottom-5 -left-3 hidden items-center gap-3 rounded-2xl border border-zinc-700/80 bg-[#171719] px-4 py-3 shadow-xl sm:flex lg:-left-8">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime/10 text-lime"><Zap size={17}/></div>
              <div><p className="text-xs font-bold">Small promises.</p><p className="mt-0.5 text-[10px] text-zinc-500">Kept together.</p></div>
            </div>
          </div>
        </section>

        <section className="border-t border-white/[0.08] py-14 sm:py-20">
          <div className="max-w-xl">
            <p className="text-[10px] font-bold tracking-[.2em] text-lime sm:text-xs">BUILT FOR CONSISTENCY</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Make showing up a shared habit.</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-500 sm:text-base sm:leading-7">A simple structure for people who want to keep promises to themselves, with a little support from others.</p>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-3 sm:gap-5 lg:mt-12">
            {[
              { Icon: Users, title: "A squad that gets it", desc: "Invite 1–3 people who want to build alongside you. Everyone has their own daily habit." },
              { Icon: Shield, title: "Respectful accountability", desc: "See check-in status without turning someone's difficult day into public punishment." },
              { Icon: Zap, title: "Progress you can feel", desc: "Build your streak, earn progress, and celebrate consistency over time." },
            ].map(({Icon, title, desc}) => (
              <article key={title} className="panel rounded-2xl p-5 sm:p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime/[0.08] text-lime"><Icon size={20}/></div>
                <h3 className="mt-5 text-base font-bold sm:text-lg">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-500">{desc}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] py-7 text-center text-xs text-zinc-600 sm:flex-row sm:text-left">
          <span>VOWLY · Keep the promise. Together.</span>
          <span>Free to use · No real-money stakes</span>
        </footer>
      </div>
    </main>
  );
}

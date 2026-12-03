import Link from "next/link";
import { ArrowUpRight, Flame, Shield, Users, Zap, Check, LockKeyhole, Sparkles } from "lucide-react";

const members = [
  { name: "Maya", initials: "M", done: true, habit: "Morning run" },
  { name: "Ethan", initials: "E", done: true, habit: "Read 20 pages" },
  { name: "You", initials: "Y", done: false, habit: "Your daily vow" },
  { name: "Noah", initials: "N", done: true, habit: "Practice guitar" },
];

const features = [
  { Icon: Users, title: "A squad that gets it", desc: "Invite up to 3 people who want to build alongside you. Everyone has their own daily habit." },
  { Icon: Shield, title: "Respectful accountability", desc: "See check-in status without turning someone's difficult day into public punishment." },
  { Icon: Zap, title: "Progress you can feel", desc: "Build your streak, earn progress, and celebrate consistency over time." },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[760px] bg-[radial-gradient(ellipse_at_12%_0%,rgba(163,230,53,0.13),transparent_48%),radial-gradient(ellipse_at_90%_35%,rgba(163,230,53,0.07),transparent_38%)]" />
      <div className="relative mx-auto w-full max-w-[1720px] px-5 sm:px-8 lg:px-14 2xl:px-20">
        <header className="flex min-h-[76px] items-center justify-between border-b border-white/[0.08] sm:min-h-[88px]">
          <Link href="/" aria-label="VOWLY home" className="text-[22px] font-black tracking-[.2em] sm:text-2xl lg:text-[27px]">VOWLY<span className="text-lime">.</span></Link>
          <nav className="flex items-center gap-3 sm:gap-6">
            <span className="hidden text-sm text-zinc-500 md:inline">A better way to show up.</span>
            <span className="rounded-full border border-zinc-700/80 bg-zinc-900/60 px-3 py-2 text-[9px] font-bold tracking-[.16em] text-zinc-400 sm:px-4 sm:text-[10px]">BETA</span>
            <a href="/auth?mode=signin" className="inline-flex min-h-10 items-center rounded-full border border-zinc-700 px-4 text-xs font-semibold text-zinc-200 transition hover:border-lime/60 hover:text-lime sm:min-h-11 sm:px-5 sm:text-sm">Sign in</a>
          </nav>
        </header>

        <section className="grid items-center gap-10 pb-16 pt-14 sm:gap-14 sm:pb-20 sm:pt-20 lg:min-h-[min(850px,calc(100svh-88px))] lg:grid-cols-[1.08fr_.92fr] lg:gap-12 lg:py-16 xl:gap-20 2xl:gap-28">
          <div className="relative z-10 mx-auto w-full max-w-[820px] lg:mx-0">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-lime/20 bg-lime/[0.06] px-3.5 py-2 text-[9px] font-bold tracking-[.16em] text-lime sm:mb-8 sm:px-4 sm:text-[11px] lg:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-lime shadow-[0_0_12px_#A3E635]" />
              SMALL SQUAD. REAL FOLLOW-THROUGH.
            </div>
            <h1 className="max-w-[900px] text-[clamp(3.45rem,12.2vw,5.3rem)] font-black leading-[.94] tracking-[-.078em] sm:text-[clamp(4.5rem,9vw,6.5rem)] lg:text-[clamp(5.1rem,6.6vw,8.1rem)]">
              Your habits need a <span className="text-lime">witness.</span>
            </h1>
            <p className="mt-6 max-w-[650px] text-[15px] leading-7 text-zinc-400 sm:mt-8 sm:text-lg sm:leading-8 lg:text-xl lg:leading-9">
              Make a daily vow with 2 to 4 people. Show up, check in, and build consistency together. Support without pressure. Just follow-through.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:items-center">
              <a href="/auth" className="group inline-flex min-h-[58px] w-full items-center justify-center gap-3 rounded-2xl bg-lime px-7 py-4 text-base font-extrabold text-ink shadow-[0_12px_45px_rgba(163,230,53,.15)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_55px_rgba(163,230,53,.24)] active:scale-[.98] sm:w-auto sm:min-h-16 sm:px-9 sm:text-lg">
                Start a Vow <ArrowUpRight size={20} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
              <span className="flex items-center justify-center gap-2 py-2 text-xs text-zinc-500 sm:justify-start sm:px-2 sm:text-sm"><LockKeyhole size={14}/> A small group. One daily promise.</span>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 border-t border-white/[0.08] pt-5 text-[11px] text-zinc-500 sm:mt-12 sm:gap-x-8 sm:pt-6 sm:text-sm">
              <span className="flex items-center gap-2"><Check size={15} className="text-lime"/> 2 to 4 person squads</span>
              <span className="flex items-center gap-2"><Check size={15} className="text-lime"/> Daily check-ins</span>
              <span className="flex items-center gap-2"><Check size={15} className="text-lime"/> Progress that stays yours</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[700px] lg:ml-auto lg:max-w-none">
            <div aria-hidden="true" className="absolute -inset-5 rounded-[3rem] bg-lime/[0.055] blur-3xl sm:-inset-10" />
            <div className="panel relative rounded-[26px] p-4 shadow-[0_30px_100px_rgba(0,0,0,.48)] sm:rounded-[32px] sm:p-7 lg:rounded-[36px] lg:p-8 xl:p-10">
              <div className="flex items-start justify-between gap-3 sm:gap-4">
                <div>
                  <p className="text-[9px] font-bold tracking-[.2em] text-zinc-500 sm:text-xs">LIVE SQUAD PREVIEW</p>
                  <h2 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl lg:text-[28px]">The 7AM Club</h2>
                  <p className="mt-1 text-[11px] text-zinc-500 sm:text-sm">Showing up, one day at a time.</p>
                </div>
                <div className="shrink-0 rounded-xl border border-amber/20 bg-amber/[0.08] px-3 py-2.5 text-amber sm:rounded-2xl sm:px-4 sm:py-3">
                  <div className="flex items-center gap-2"><Flame size={17}/><span className="font-mono text-lg font-bold sm:text-xl">06</span></div>
                  <p className="mt-1 text-[8px] font-bold tracking-wider text-amber/70 sm:text-[9px]">DAY STREAK</p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-8 sm:grid-cols-4 sm:gap-3">
                {members.map((member) => (
                  <div key={member.name} className="rounded-xl border border-white/[0.06] bg-black/20 px-2.5 py-3.5 text-center sm:rounded-2xl sm:px-3 sm:py-5">
                    <div className={`mx-auto flex h-11 w-11 items-center justify-center rounded-xl border text-base font-black sm:h-14 sm:w-14 sm:rounded-2xl sm:text-lg ${member.done ? "border-lime/30 bg-lime/[0.09] text-lime" : "border-amber/30 bg-amber/[0.08] text-amber"}`}>{member.initials}</div>
                    <p className="mt-2.5 text-xs font-bold sm:mt-3 sm:text-sm">{member.name}</p>
                    <p className="mt-1 min-h-8 text-[9px] leading-4 text-zinc-500 sm:text-[10px]">{member.habit}</p>
                    <span className={`mt-2 inline-flex items-center gap-1 text-[8px] font-extrabold tracking-wide sm:text-[9px] ${member.done ? "text-lime" : "text-amber"}`}>
                      {member.done ? <><Check size={11}/> CHECKED IN</> : <><Sparkles size={11}/> YOUR TURN</>}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl border border-white/[0.06] bg-black/25 p-3.5 sm:mt-6 sm:rounded-2xl sm:p-5">
                <div className="flex items-center justify-between text-[11px] sm:text-sm">
                  <span className="text-zinc-400">Today&apos;s squad check-ins</span>
                  <span className="font-mono font-bold text-lime">3 <span className="text-zinc-600">/ 4</span></span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800"><div className="h-full w-3/4 rounded-full bg-lime shadow-[0_0_14px_rgba(163,230,53,.35)]"/></div>
                <div className="mt-3 flex items-center justify-between gap-3 text-[9px] text-zinc-500 sm:mt-4 sm:text-xs">
                  <span className="flex items-center gap-1.5"><Shield size={13} className="text-lime"/> Squad progress</span>
                  <span>One check-in at a time</span>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-center gap-2 text-center text-[9px] text-zinc-500 sm:mt-4 sm:text-xs"><LockKeyhole size={13}/> Your personal progress is never erased by someone else&apos;s miss.</div>
            </div>
            <div className="absolute -bottom-5 -left-3 hidden items-center gap-3 rounded-2xl border border-zinc-700/80 bg-[#171719] px-4 py-3 shadow-xl sm:flex lg:-left-7">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime/10 text-lime"><Zap size={17}/></div>
              <div><p className="text-xs font-bold">Small promises.</p><p className="mt-0.5 text-[10px] text-zinc-500">Kept together.</p></div>
            </div>
          </div>
        </section>

        <section className="border-t border-white/[0.08] py-14 sm:py-20 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold tracking-[.2em] text-lime sm:text-xs">BUILT FOR CONSISTENCY</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">Make showing up a shared habit.</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-500 sm:text-base sm:leading-7 lg:text-lg">A simple structure for people who want to keep promises to themselves, with a little support from others.</p>
          </div>
          <div className="mt-8 grid gap-3 sm:mt-10 sm:grid-cols-3 sm:gap-5 lg:mt-14">
            {features.map(({Icon, title, desc}) => (
              <article key={title} className="panel rounded-2xl p-5 sm:p-6 lg:rounded-3xl lg:p-8">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime/[0.08] text-lime"><Icon size={20}/></div>
                <h3 className="mt-5 text-base font-bold sm:text-lg lg:text-xl">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-500">{desc}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] py-7 text-center text-[11px] text-zinc-600 sm:flex-row sm:text-left sm:text-xs">
          <span>VOWLY · Keep the promise. Together.</span>
          <span>VOWLY · Prove Your Word · Built by Koglesh R. Murugan</span>
        </footer>
      </div>
    </main>
  );
}

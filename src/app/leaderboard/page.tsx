import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Flame, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { UserAvatar } from "@/components/ui/UserAvatar";

type Leader = {
  rank_position: number;
  username: string;
  avatar_url: string | null;
  xp_points: number;
  current_streak: number;
  rank_tier: string;
  is_current_user: boolean;
};

export default async function LeaderboardPage() {
  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");

  const { data, error } = await db.rpc("get_global_leaderboard");
  const entries = (data ?? []) as Leader[];
  return <main className="mx-auto min-h-screen max-w-none border-0 px-5 pb-10">
    <header className="flex items-center justify-between py-6">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-zinc-400"><ArrowLeft size={16} /> Dashboard</Link>
      <span className="text-lg font-black tracking-[.2em]">VOWLY<span className="text-lime">.</span></span>
    </header>
    <div className="mt-8 flex items-center gap-3"><div className="rounded-xl bg-lime/10 p-3 text-lime"><Trophy size={24} /></div><div><p className="text-xs font-bold tracking-[.16em] text-lime">COMMUNITY</p><h1 className="text-3xl font-black">Global leaderboard</h1></div></div>
    <p className="mt-3 text-sm leading-6 text-zinc-500">A snapshot of earned XP and consistency. Rankings are optional context, not a measure of personal worth.</p>
    {error ? <p role="alert" className="mt-6 rounded-xl border border-red-500/30 p-4 text-sm text-red-300">Leaderboard is temporarily unavailable.</p> :
      entries.length === 0 ? <p className="panel mt-6 rounded-2xl p-5 text-sm text-zinc-400">No rankings yet. Complete a check-in to begin.</p> :
      <div className="mt-7 space-y-2">{entries.map((entry) => <div key={entry.rank_position} className={`flex items-center gap-3 rounded-2xl border p-4 shadow-[inset_0_1px_0_rgba(255,255,255,.04)] ${entry.is_current_user ? "border-lime/40 bg-lime/5" : "border-white/[0.07] bg-panel"}`}>
        <span className={"w-8 text-center font-mono text-sm font-black " + (entry.rank_position === 1 ? "text-amber" : entry.rank_position === 2 ? "text-zinc-300" : entry.rank_position === 3 ? "text-orange-300" : "text-zinc-500")}>#{entry.rank_position}</span>
        <UserAvatar name={entry.username} username={entry.username} avatarUrl={entry.avatar_url} size={40} currentUser={entry.is_current_user} />
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-1.5"><p className="truncate text-sm font-semibold">{entry.username}{entry.is_current_user ? " · You" : ""}</p>{entry.username.toLowerCase() === "koglesh" && <span className="rounded-md border border-lime/20 bg-lime/[0.07] px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider text-lime">FOUNDER</span>}</div><p className="mt-1 text-[11px] text-zinc-500">{entry.rank_tier} · {entry.current_streak} day streak</p></div>
        <div className="text-right"><p className="font-mono text-sm font-bold text-lime">{entry.xp_points}</p><p className="text-[9px] text-zinc-600">XP</p></div>
        {entry.rank_position === 1 && <Flame className="text-amber" size={16} />}
      </div>)}</div>}
    <p className="mt-6 text-center text-[11px] leading-5 text-zinc-600">Only display name, avatar, XP, streak and rank are shown. Email and proof photos are never displayed here.</p>
    <footer className="mt-8 border-t border-[#111315]/[0.08] pt-4 text-center text-[10px] text-[#868C98]">© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</footer>
  </main>;
}

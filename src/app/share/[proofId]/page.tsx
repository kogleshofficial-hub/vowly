import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareCardActions, type ShareCardData } from "@/components/share-card-actions";
import { createClient } from "@/lib/supabase/server";

type ShareRow = {
  username: string;
  xp_earned: number;
  proof_date: string;
  current_streak: number;
  rank_tier: string;
};

export default async function SharePage({ params }: { params: Promise<{ proofId: string }> }) {
  const { proofId } = await params;
  const db = await createClient();
  if (!db) notFound();
  const { data, error } = await db.rpc("get_public_share_card", { p_token: proofId });
  if (error) notFound();
  const payload = data as ShareRow[] | ShareRow | null;
  const row = Array.isArray(payload) ? payload[0] : payload;
  if (!row) notFound();

  const card: ShareCardData = {
    username: row.username,
    xpEarned: row.xp_earned,
    proofDate: row.proof_date,
    currentStreak: row.current_streak,
    rankTier: row.rank_tier
  };

  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center border-x border-zinc-800/80 bg-ink p-5">
    <article className="relative flex aspect-[9/16] w-full flex-col justify-between overflow-hidden rounded-[2rem] border border-zinc-700 bg-[radial-gradient(ellipse_at_50%_38%,rgba(163,230,53,.15),transparent_55%),#121215] p-7">
      <div>
        <p className="text-sm font-black tracking-[.3em]">VOWLY<span className="text-lime">.</span></p>
        <p className="mt-20 text-xs font-bold tracking-[.2em] text-lime">LIVE CHECK-IN</p>
        <h1 className="mt-4 text-5xl font-black leading-none tracking-tight">I kept<br />my vow.</h1>
        <p className="mt-5 text-sm leading-6 text-zinc-400">One small promise, kept today.</p>
      </div>
      <div>
        <div className="mb-7 flex items-end justify-between">
          <div><p className="text-xs text-zinc-500">CURRENT STREAK</p><p className="mt-1 text-5xl font-black text-amber">{card.currentStreak}<span className="ml-1 text-base">days</span></p></div>
          <div className="text-right"><p className="text-xs text-zinc-500">XP EARNED</p><p className="mt-1 text-3xl font-black text-lime">+{card.xpEarned}</p></div>
        </div>
        <div className="border-t border-zinc-700 pt-5"><p className="text-lg font-bold">{card.username}</p><p className="mt-1 text-xs text-zinc-500">{card.rankTier} · {card.proofDate}</p></div>
        <p className="mt-8 text-center text-[10px] font-bold tracking-[.22em] text-zinc-600">© 2026 VOWLY · Prove Your Word</p>
      </div>
    </article>
    <ShareCardActions card={card} />
    <p className="mt-3 text-center text-[10px] leading-5 text-zinc-600">This card shares only your selected check-in summary. It does not expose your photo, email or habit details.</p>
    <Link href="/" className="mt-5 text-center text-xs text-zinc-500">Create your own VOWLY squad</Link>
  </main>;
}

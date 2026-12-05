import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareCardActions, type ShareCardData } from "@/components/share-card-actions";
import { getPublicShareCard } from "@/lib/share-card";

const BASE_URL = "https://vowly-ochre.vercel.app";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ proofId: string }>;
}): Promise<Metadata> {
  const { proofId } = await params;
  const row = await getPublicShareCard(proofId);
  if (!row) {
    return {
      title: "Shared check-in unavailable · VOWLY",
      robots: { index: false, follow: false },
    };
  }

  const title = row.username + " kept a promise · VOWLY";
  const description = row.username + " recorded a VOWLY check-in. " +
    row.current_streak + " day streak · " + row.xp_earned + " XP.";

  return {
    title,
    description,
    alternates: { canonical: BASE_URL + "/share/" + proofId },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      url: BASE_URL + "/share/" + proofId,
      siteName: "VOWLY",
      title,
      description,
      images: [{
        url: BASE_URL + "/share/" + proofId + "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "A VOWLY shared check-in card",
      }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [BASE_URL + "/share/" + proofId + "/opengraph-image"],
    },
  };
}

export default async function SharePage({
  params,
}: {
  params: Promise<{ proofId: string }>;
}) {
  const { proofId } = await params;
  const row = await getPublicShareCard(proofId);
  if (!row) notFound();

  const card: ShareCardData = {
    username: row.username,
    xpEarned: row.xp_earned,
    proofDate: row.proof_date,
    currentStreak: row.current_streak,
    rankTier: row.rank_tier,
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center border-x border-zinc-200/80 bg-canvas p-5">
      <article className="dark-hardware relative flex aspect-[9/16] w-full flex-col justify-between overflow-hidden rounded-[2rem] border border-zinc-700 bg-[radial-gradient(ellipse_at_50%_38%,rgba(16,185,129,.15),transparent_55%),#121215] p-7">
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
          <p className="mt-8 text-center text-[8px] font-semibold leading-5 tracking-normal text-zinc-500">© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</p>
        </div>
      </article>
      <ShareCardActions card={card} />
      <p className="mt-3 text-center text-[10px] leading-5 text-zinc-600">This card shares only the check-in summary the member chose to share. It does not expose a photo, email or habit details.</p>
      <Link href="/" className="mt-5 text-center text-xs text-zinc-500">Create your own VOWLY squad</Link>
    </main>
  );
}

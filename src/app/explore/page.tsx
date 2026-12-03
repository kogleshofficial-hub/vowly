import { redirect } from "next/navigation";
import { Compass } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ExploreFeed } from "@/components/feed/ExploreFeed";
import type { ProofFeedItem } from "@/components/feed/ProofCard";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");

  const { data, error } = await db.rpc("get_vowly_proof_feed", {
    p_squad_id: null,
    p_public_only: true,
    p_limit: 60,
  });

  const rows = (data ?? []) as ProofFeedItem[];
  const entries: ProofFeedItem[] = await Promise.all(rows.map(async (entry) => {
    const { data: signed } = await db.storage.from("proof-images").createSignedUrl(entry.image_path ?? "", 900);
    return { ...entry, imageUrl: signed?.signedUrl ?? null, locked: false };
  }));

  return (
    <main className="w-full pb-8">
      <header className="surface-card overflow-hidden rounded-[24px] bg-[radial-gradient(circle_at_90%_0%,rgba(163,230,53,.10),transparent_40%),#111114] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-lime">
          <Compass size={17} />
          <p className="text-[10px] font-black tracking-[.2em]">COMMUNITY</p>
        </div>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Explore</h1>
        <p className="mt-2 max-w-md text-xs leading-5 text-zinc-500">Real check-ins shared publicly by people building habits one day at a time.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full border border-lime/20 bg-lime/[0.06] px-3 py-1.5 text-[9px] font-bold text-lime">PUBLIC BY CHOICE</span>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[9px] font-bold text-zinc-400">NO PRIVATE SQUAD PHOTOS</span>
        </div>
      </header>

      <ExploreFeed
        entries={entries}
        currentUserId={user.id}
        error={error ? "Public posts are temporarily unavailable." : undefined}
      />
    </main>
  );
}

import { redirect } from "next/navigation";
import { Compass } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ExploreFeed } from "@/components/feed/ExploreFeed";
import type { ProofFeedItem } from "@/components/feed/ProofCard";

export const dynamic = "force-dynamic";
const ARCHIVE_PAGE_SIZE = 20;

async function withSignedImages(db: Awaited<ReturnType<typeof createClient>>, rows: ProofFeedItem[]) {
  if (!db) return [];
  const squadIds = Array.from(new Set(rows.map((entry) => entry.squad_id)));
  const { data: missionRows } = squadIds.length > 0
    ? await db.rpc("get_public_squad_mission_tags", { p_squad_ids: squadIds })
    : { data: [] as { squad_id: string; mission_tag: string }[] };
  const missionMap = new Map<string, string>(
    (missionRows ?? []).map((row: { squad_id: string; mission_tag: string }) => [row.squad_id, row.mission_tag] as [string, string])
  );
  return Promise.all(rows.map(async (entry) => {
    const mission_tag = missionMap.get(entry.squad_id) ?? null;
    if (!entry.image_path) return { ...entry, mission_tag, imageUrl: null, locked: false };
    const { data } = await db.storage.from("proof-images").createSignedUrl(entry.image_path, 900);
    return { ...entry, mission_tag, imageUrl: data?.signedUrl ?? null, locked: false };
  }));
}

export default async function ExplorePage() {
  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  const feedRpc = user ? "get_vowly_public_proof_feed" : "get_public_discovery_feed";

  const [liveResult, archiveResult] = await Promise.all([
    db.rpc(feedRpc, {
      p_since: "1970-01-01T00:00:00.000Z",
      p_before: null,
      p_search: null,
      p_limit: 40,
      p_offset: 0,
    }),
    db.rpc(feedRpc, {
      p_since: null,
      p_before: "1970-01-01T00:00:00.000Z",
      p_search: null,
      p_limit: ARCHIVE_PAGE_SIZE,
      p_offset: 0,
    }),
  ]);

  const liveRows = (liveResult.data ?? []) as ProofFeedItem[];
  const archiveRows = (archiveResult.data ?? []) as ProofFeedItem[];
  const liveEntries = user
    ? await withSignedImages(db, liveRows)
    : liveRows.map((entry) => ({ ...entry, imageUrl: null, locked: false, mission_tag: null }));
  const archiveEntries = user
    ? await withSignedImages(db, archiveRows)
    : archiveRows.map((entry) => ({ ...entry, imageUrl: null, locked: false, mission_tag: null }));

  return (
    <main className="w-full pb-8">
      <header className="surface-card overflow-hidden rounded-[24px] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-[#D95D39]">
          <Compass size={17} />
          <p className="text-[10px] font-bold tracking-[.18em]">COMMUNITY DISCOVERY</p>
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Explore</h1>
        <p className="mt-2 max-w-md text-xs leading-5 text-zinc-500">A live window of real public check-ins, with older proof trails kept searchable in the archive.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full border border-[#15803D]/15 bg-[#DCFCE7] px-3 py-1.5 text-[9px] font-bold tracking-[.06em] text-[#15803D]">PUBLIC BY CHOICE</span>
          <span className="rounded-full border border-[#111315]/[0.08] bg-[#F3F2EE] px-3 py-1.5 text-[9px] font-bold tracking-[.06em] text-[#525866]">PRIVATE SQUAD PROOFS STAY PRIVATE</span>
        </div>
      </header>

      <ExploreFeed
        entries={liveEntries}
        archiveEntries={archiveEntries}
        currentUserId={user?.id ?? ""}
        guest={!user}
        liveError={liveResult.error ? "The live public feed could not be loaded. No sample posts are shown." : undefined}
        archiveError={archiveResult.error ? "The archive could not be loaded." : undefined}
      />
    </main>
  );
}

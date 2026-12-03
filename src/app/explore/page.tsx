import { Compass, Flame, ShieldCheck, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { PublicCommunityEntry } from "@/types/vowly";

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(value + "T00:00:00"));
}

export default async function ExplorePage() {
  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");

  const { data, error } = await db.rpc("get_public_community_feed");
  const entries = (data ?? []) as PublicCommunityEntry[];

  return (
    <div className="w-full">
      <header>
        <div className="flex items-center gap-2 text-lime">
          <Compass size={17} />
          <p className="text-[10px] font-bold tracking-[.18em]">COMMUNITY</p>
        </div>
        <h1 className="mt-2 text-3xl font-black tracking-tight">Explore</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-500">
          Check-ins shared by people who have chosen to make their profile public.
        </p>
      </header>

      {error ? (
        <div role="alert" className="mt-6 rounded-2xl border border-red-500/30 p-4 text-sm text-red-300">
          Public community posts are temporarily unavailable.
        </div>
      ) : entries.length === 0 ? (
        <section className="mt-7 rounded-2xl border border-white/[0.08] bg-[#111114] p-6 text-center">
          <Users size={28} className="mx-auto text-zinc-500" />
          <h2 className="mt-4 text-base font-bold">The community is just getting started</h2>
          <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-zinc-500">
            Public check-ins appear here after someone enables public visibility and shares a check-in card.
          </p>
          <p className="mt-4 text-[10px] text-zinc-600">
            Private squad photos, email addresses and habit titles are never shown in this feed.
          </p>
        </section>
      ) : (
        <div className="mt-6 space-y-3">
          {entries.map((entry, index) => (
            <article key={entry.username + entry.created_at + index} className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-zinc-800 text-sm font-bold text-lime">
                  {entry.avatar_url
                    ? <img src={entry.avatar_url} alt="" className="h-full w-full object-cover" />
                    : entry.display_name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-bold">{entry.display_name}</p>
                    {entry.username.toLowerCase() === "koglesh" && (
                      <span className="rounded-md border border-lime/20 bg-lime/[0.07] px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider text-lime">FOUNDER</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[10px] text-zinc-600">@{entry.username} · {formatDate(entry.proof_date)}</p>
                </div>
                <span className="rounded-full border border-lime/15 bg-lime/[0.06] px-2 py-1 text-[9px] font-bold text-lime">PUBLIC</span>
              </div>
              <div className="mt-4 rounded-xl border border-white/[0.06] bg-black/20 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-zinc-200">Daily check-in recorded</p>
                    <p className="mt-1 text-[10px] text-zinc-500">{entry.rank_tier} · {entry.current_streak} day streak</p>
                  </div>
                  <ShieldCheck size={19} className="text-lime" />
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                  <span className="flex items-center gap-1.5 text-[10px] text-zinc-500">
                    <Flame size={12} className="text-amber" /> {entry.current_streak} day streak
                  </span>
                  <span className="font-mono text-sm font-bold text-lime">+{entry.xp_earned} XP</span>
                </div>
              </div>
              <p className="mt-3 text-[10px] text-zinc-600">
                {entry.ai_assessed
                  ? "Image relevance review completed. This does not establish that the activity occurred."
                  : "Check-in recorded. No image relevance review was run."}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

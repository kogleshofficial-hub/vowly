"use client";

import { useMemo, useState } from "react";
import { Flame, Sparkles } from "lucide-react";
import { ProofCard, type ProofFeedItem } from "@/components/feed/ProofCard";

type FeedTab = "latest" | "streaks" | "fiveam";

const samplePosts: ProofFeedItem[] = [
  {
    id: "community-example-cold-shower",
    squad_id: "",
    user_id: "",
    username: "community",
    display_name: "VOWLY Community",
    avatar_url: null,
    rank_tier: "Example",
    current_streak: 0,
    habit_title: "5:00 AM Cold Shower & Deep Work",
    xp_earned: 0,
    proof_date: "",
    created_at: "2026-12-03T00:00:00.000Z",
    captured_at: null,
    capture_quality_passed: false,
    is_public: true,
    caption: "Example routine · not a real member post.",
    respect_count: 0,
    fire_count: 0,
    lightning_count: 0,
    reacted_respect: false,
    reacted_fire: false,
    reacted_lightning: false,
    comment_count: 0,
    recent_comments: [],
    vouch_count: 0,
    peer_witnessed: false,
    sample: true,
    sampleLabel: "EXAMPLE CHECK-IN",
    sampleVisual: "morning",
  },
  {
    id: "community-example-add-maths",
    squad_id: "",
    user_id: "",
    username: "community",
    display_name: "VOWLY Community",
    avatar_url: null,
    rank_tier: "Example",
    current_streak: 0,
    habit_title: "Solve 10 Add Maths Questions",
    xp_earned: 0,
    proof_date: "",
    created_at: "2026-12-03T00:00:00.000Z",
    captured_at: null,
    capture_quality_passed: false,
    is_public: true,
    caption: "Example study session · not a real member post.",
    respect_count: 0,
    fire_count: 0,
    lightning_count: 0,
    reacted_respect: false,
    reacted_fire: false,
    reacted_lightning: false,
    comment_count: 0,
    recent_comments: [],
    vouch_count: 0,
    peer_witnessed: false,
    sample: true,
    sampleLabel: "EXAMPLE CHECK-IN",
    sampleVisual: "study",
  },
  {
    id: "community-example-morning-run",
    squad_id: "",
    user_id: "",
    username: "community",
    display_name: "VOWLY Community",
    avatar_url: null,
    rank_tier: "Example",
    current_streak: 0,
    habit_title: "5km Morning Run",
    xp_earned: 0,
    proof_date: "",
    created_at: "2026-12-03T00:00:00.000Z",
    captured_at: null,
    capture_quality_passed: false,
    is_public: true,
    caption: "Example movement goal · not a real member post.",
    respect_count: 0,
    fire_count: 0,
    lightning_count: 0,
    reacted_respect: false,
    reacted_fire: false,
    reacted_lightning: false,
    comment_count: 0,
    recent_comments: [],
    vouch_count: 0,
    peer_witnessed: false,
    sample: true,
    sampleLabel: "EXAMPLE CHECK-IN",
    sampleVisual: "run",
  },
  {
    id: "community-example-reading",
    squad_id: "",
    user_id: "",
    username: "community",
    display_name: "VOWLY Community",
    avatar_url: null,
    rank_tier: "Example",
    current_streak: 0,
    habit_title: "Read 20 Pages Before Bed",
    xp_earned: 0,
    proof_date: "",
    created_at: "2026-12-03T00:00:00.000Z",
    captured_at: null,
    capture_quality_passed: false,
    is_public: true,
    caption: "Example evening habit · not a real member post.",
    respect_count: 0,
    fire_count: 0,
    lightning_count: 0,
    reacted_respect: false,
    reacted_fire: false,
    reacted_lightning: false,
    comment_count: 0,
    recent_comments: [],
    vouch_count: 0,
    peer_witnessed: false,
    sample: true,
    sampleLabel: "EXAMPLE CHECK-IN",
    sampleVisual: "reading",
  },
];

export function ExploreFeed({
  entries,
  currentUserId,
  error,
}: {
  entries: ProofFeedItem[];
  currentUserId: string;
  error?: string;
}) {
  const [tab, setTab] = useState<FeedTab>("latest");
  const visible = useMemo(() => {
    const seeded = entries.length < 5 ? [...entries, ...samplePosts] : [...entries];
    const filtered = tab === "fiveam"
      ? seeded.filter((entry) => /5\s?(?:am|:00)|05:00|five.?a\.?m/i.test(entry.habit_title))
      : [...seeded];

    if (tab === "streaks") {
      filtered.sort((a, b) => b.current_streak - a.current_streak || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else if (tab === "latest") {
      filtered.sort((a, b) => Number(Boolean(a.sample)) - Number(Boolean(b.sample)) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return filtered;
  }, [entries, tab]);

  const tabs: { id: FeedTab; label: string }[] = [
    { id: "latest", label: "Latest Check-Ins" },
    { id: "streaks", label: "Top Streaks" },
    { id: "fiveam", label: "5AM Club" },
  ];

  return (
    <section className="mt-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-black tracking-[.2em] text-lime">OPEN COMMUNITY</p>
          <h2 className="mt-1 text-xl font-black tracking-tight">Explore Public</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-[9px] font-semibold text-zinc-500"><Flame size={11} className="text-amber" /> {entries.length} real posts</span>
      </div>

      <div className="mt-4 flex gap-1 overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#111114] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,.04)]">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={"shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-bold transition " + (tab === item.id ? "bg-lime text-black shadow-[0_5px_20px_rgba(163,230,53,.13)]" : "text-zinc-500 hover:text-white")}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2.5 text-[11px] text-amber-200">{error} Example community cards are shown below.</p>}

      {visible.length === 0 ? (
        <div className="surface-card mt-5 rounded-2xl p-6 text-center">
          <Sparkles size={24} className="mx-auto text-lime" />
          <p className="mt-3 text-sm font-bold">The 5AM circle is waiting for its first post</p>
          <p className="mt-1 text-xs text-zinc-500">Share a public morning check-in to join the feed.</p>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {visible.map((entry) => <ProofCard key={entry.id} proof={entry} currentUserId={currentUserId} />)}
        </div>
      )}

      {entries.length < 5 && (
        <p className="mt-5 text-center text-[9px] leading-5 text-zinc-600">
          Example cards are inspiration prompts. They are not member uploads and do not represent verified activity.
        </p>
      )}
    </section>
  );
}

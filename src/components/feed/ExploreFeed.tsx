"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Archive, ArrowRight, Clock3, Compass, Loader2, Search, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ProofCard, type ProofFeedItem } from "@/components/feed/ProofCard";

type FeedTab = "live" | "archive";
const WINDOW_MS = 24 * 60 * 60 * 1000;
const ARCHIVE_PAGE_SIZE = 20;

function formatClock(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
}

async function attachSignedImages(rows: ProofFeedItem[]) {
  const db = createClient();
  return Promise.all(rows.map(async (entry) => {
    if (!entry.image_path) return { ...entry, imageUrl: null, locked: false };
    const { data } = await db.storage.from("proof-images").createSignedUrl(entry.image_path, 900);
    return { ...entry, imageUrl: data?.signedUrl ?? null, locked: false };
  }));
}

export function ExploreFeed({
  entries,
  archiveEntries: initialArchiveEntries,
  currentUserId,
  guest = false,
  liveError,
  archiveError,
}: {
  entries: ProofFeedItem[];
  archiveEntries: ProofFeedItem[];
  currentUserId: string;
  guest?: boolean;
  liveError?: string;
  archiveError?: string;
}) {
  const [tab, setTab] = useState<FeedTab>("live");
  const [liveEntries, setLiveEntries] = useState(entries);
  const [archiveEntries, setArchiveEntries] = useState(initialArchiveEntries);
  const [archiveSearch, setArchiveSearch] = useState("");
  const [activeArchiveSearch, setActiveArchiveSearch] = useState("");
  const [archiveOffset, setArchiveOffset] = useState(initialArchiveEntries.length);
  const [archiveHasMore, setArchiveHasMore] = useState(initialArchiveEntries.length === ARCHIVE_PAGE_SIZE);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveMessage, setArchiveMessage] = useState("");
  const [liveMessage, setLiveMessage] = useState(liveError ?? "");
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const current = Date.now();
      setNow(current);
      setMounted(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [guest]);

  useEffect(() => {
    if (!mounted) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [mounted]);

  const refreshLive = useCallback(async (active: () => boolean = () => true) => {
    const db = createClient();
    const { data, error } = await db.rpc(guest ? "get_public_discovery_feed" : "get_vowly_public_proof_feed", {
      p_since: "1970-01-01T00:00:00.000Z",
      p_before: null,
      p_search: null,
      p_limit: 40,
      p_offset: 0,
    });

    if (error) {
      if (active()) setLiveMessage("The public feed could not refresh. Existing verified posts remain visible.");
      return;
    }

    const rows = (data ?? []) as ProofFeedItem[];
    const signed = guest
      ? rows.map((entry) => ({ ...entry, imageUrl: null, locked: false }))
      : await attachSignedImages(rows);
    if (active()) {
      setLiveEntries(signed);
      setLiveMessage("");
    }
  }, [guest]);

  useEffect(() => {
    if (!mounted) return;
    let active = true;
    const db = createClient();
    const isActive = () => active;

    let channel: ReturnType<typeof db.channel> | null = null;
    if (!guest) {
      channel = db
        .channel("vowly-public-explore-" + currentUserId)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "daily_proofs",
            filter: "is_public=eq.true",
          },
          () => {
            void refreshLive(isActive);
          },
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR" && active) {
            setLiveMessage("Live updates are reconnecting. The feed will keep checking for new public vows.");
          }
        });
    }

    const initialRefresh = window.setTimeout(() => void refreshLive(isActive), 0);
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshLive(isActive);
    }, 45000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void refreshLive(isActive);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.clearTimeout(initialRefresh);
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisibility);
      if (channel) void db.removeChannel(channel);
    };
  }, [currentUserId, guest, mounted, refreshLive]);

  const visibleLive = useMemo(() => {
    const currentTime = mounted ? now : 0;
    return liveEntries
      .filter((entry) => new Date(entry.created_at).getTime() >= currentTime - WINDOW_MS)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [liveEntries, mounted, now]);

  const nextExpiry = visibleLive.reduce((earliest, entry) => {
    const expiry = new Date(entry.created_at).getTime() + WINDOW_MS;
    return Math.min(earliest, expiry);
  }, Number.POSITIVE_INFINITY);
  const countdown = mounted
    ? formatClock(Number.isFinite(nextExpiry) ? nextExpiry - now : WINDOW_MS)
    : "--:--:--";

  async function runArchiveSearch(event?: FormEvent<HTMLFormElement>, offset = 0) {
    event?.preventDefault();
    if (archiveBusy) return;
    setArchiveBusy(true);
    setArchiveMessage("");

    try {
      const db = createClient();
      const { data, error } = await db.rpc(guest ? "get_public_discovery_feed" : "get_vowly_public_proof_feed", {
        p_since: null,
        p_before: "1970-01-01T00:00:00.000Z",
        p_search: archiveSearch.trim() || null,
        p_limit: ARCHIVE_PAGE_SIZE,
        p_offset: offset,
      });
      if (error) throw error;

      const rows = (data ?? []) as ProofFeedItem[];
      const signed = guest
        ? rows.map((entry) => ({ ...entry, imageUrl: null, locked: false }))
        : await attachSignedImages(rows);
      setArchiveEntries((current) => offset === 0 ? signed : [...current, ...signed]);
      setArchiveOffset(offset + signed.length);
      setArchiveHasMore(signed.length === ARCHIVE_PAGE_SIZE);
      setActiveArchiveSearch(archiveSearch.trim());
    } catch {
      setArchiveMessage("Past public vows could not be loaded. Check your connection and try again.");
    } finally {
      setArchiveBusy(false);
    }
  }

  return (
    <section className="mt-6">
      {guest && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#D95D39]/20 bg-[#D95D39]/[0.05] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold text-[#A84123]">A public window into real progress</p>
            <p className="mt-1 text-[11px] leading-5 text-[#525866]">Browse check-ins shared by members. Sign in to support someone or start your own squad.</p>
          </div>
          <Link href="/auth" className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[#D95D39] px-4 py-2 text-xs font-bold text-white">Join VOWLY</Link>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold tracking-[.18em] text-zinc-500">PUBLIC DISCOVERY</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight">Explore Public</h2>
          <p className="mt-1 text-xs text-zinc-500">Every post comes from an authenticated VOWLY member who chose to share it.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#15803D]/15 bg-[#DCFCE7] px-3 py-1.5 text-[10px] font-semibold text-[#15803D]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
          REAL MEMBER PROOF
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-[#111315]/[0.08] bg-[#F3F2EE] p-1">
        <button
          type="button"
          onClick={() => setTab("live")}
          aria-pressed={tab === "live"}
          className={"min-h-11 rounded-lg px-3 text-xs font-semibold transition " + (tab === "live" ? "bg-white text-[#111315] shadow-sm" : "text-[#525866] hover:text-[#111315]")}
        >
          <Compass size={14} className="mr-1.5 inline" /> Live 24h Feed
        </button>
        <button
          type="button"
          onClick={() => setTab("archive")}
          aria-pressed={tab === "archive"}
          className={"min-h-11 rounded-lg px-3 text-xs font-semibold transition " + (tab === "archive" ? "bg-white text-[#111315] shadow-sm" : "text-[#525866] hover:text-[#111315]")}
        >
          <Archive size={14} className="mr-1.5 inline" /> Search & Past Archive
        </button>
      </div>

      {tab === "live" ? (
        <div className="mt-5">
          <div className="surface-card rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold tracking-[.16em] text-[#D95D39]">ROLLING DISCOVERY WINDOW</p>
                <h3 className="mt-1 text-base font-bold">Today&apos;s Live Vows</h3>
                <p className="mt-1 text-[11px] text-zinc-500">Only real public check-ins from the last 24 hours.</p>
              </div>
              <div className="rounded-xl border border-[#D95D39]/20 bg-[#D95D39]/[0.06] px-3 py-2 text-right">
                <p className="text-[9px] font-bold tracking-[.1em] text-[#A84123]">RESETS IN</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#D95D39]">{countdown}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 border-t border-[#111315]/[0.08] pt-3 text-[10px] text-zinc-500">
              <Clock3 size={13} />
              <span>Refreshes continuously. Posts leave this feed 24 hours after creation.</span>
            </div>
          </div>

          {liveMessage && <p role="status" className="mt-4 rounded-xl border border-[#D95D39]/20 bg-[#D95D39]/[0.05] px-3 py-2.5 text-xs text-[#A84123]">{liveMessage}</p>}

          {visibleLive.length === 0 ? (
            liveMessage ? (
              <div className="surface-card mt-5 rounded-2xl px-5 py-10 text-center">
                <Compass size={25} className="mx-auto text-[#D95D39]" />
                <h3 className="mt-3 text-base font-bold">Live vows are temporarily unavailable.</h3>
                <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-zinc-500">The feed has not returned a complete result, so VOWLY will not label it empty. Try refreshing the public feed.</p>
                <button type="button" onClick={() => void refreshLive()} className="btn-primary mt-5 inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-bold">Try Again</button>
              </div>
            ) : (
              <div className="surface-card mt-5 overflow-hidden rounded-[24px] border border-zinc-200/80 bg-white px-5 py-10 text-center shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:px-8">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <Sparkles size={23} strokeWidth={1.75} />
                </span>
                <p className="mt-4 text-[9px] font-bold tracking-[0.16em] text-emerald-700">THE PUBLIC WINDOW IS OPEN</p>
                <h3 className="mx-auto mt-3 max-w-xl font-display text-lg font-semibold leading-7 tracking-[-0.035em] text-zinc-950">Today&apos;s 24-hour live feed is open · Be the first to seal a public vow today</h3>
                <p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-zinc-500">A check-in appears here only when its creator chooses to share it publicly.</p>
                <Link href={guest ? "/auth" : "/dashboard"} className="btn-verified mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-b-[3px] border-emerald-800 px-6 py-3 text-xs font-extrabold text-white transition active:translate-y-[2px] active:border-b">
                  Start a Free Vow <ArrowRight size={15} />
                </Link>
              </div>
            )
          ) : (
            <div className="mt-5 space-y-5">
              {visibleLive.map((entry) => <ProofCard key={entry.id} proof={entry} currentUserId={currentUserId} guest={guest} />)}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-5">
          <form onSubmit={(event) => void runArchiveSearch(event, 0)} className="surface-card rounded-2xl p-4 sm:p-5">
            <label htmlFor="archive-search" className="block text-xs font-semibold text-[#525866]">Search by habit, @username, or keyword</label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <div className="flex min-h-12 flex-1 items-center gap-2 rounded-xl border border-[#111315]/[0.08] bg-[#F3F2EE] px-3">
                <Search size={16} className="shrink-0 text-[#868C98]" />
                <input
                  id="archive-search"
                  value={archiveSearch}
                  onChange={(event) => setArchiveSearch(event.target.value)}
                  placeholder="Try @username or morning run"
                  maxLength={80}
                  className="w-full bg-transparent text-sm text-[#111315] outline-none placeholder:text-[#868C98]"
                />
              </div>
              <button type="submit" disabled={archiveBusy} className="btn-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-xs font-bold disabled:opacity-60">
                {archiveBusy ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
                Search archive
              </button>
            </div>
            <p className="mt-3 text-[10px] leading-5 text-zinc-500">Older than 24 hours. Search covers public habit names, captions and member usernames.</p>
          </form>

          {archiveMessage && <p role="alert" className="mt-4 rounded-xl border border-[#D95D39]/20 bg-[#D95D39]/[0.05] px-3 py-2.5 text-xs text-[#A84123]">{archiveMessage}</p>}
          {archiveError && !activeArchiveSearch && <p role="status" className="mt-4 text-xs text-zinc-500">{archiveError}</p>}

          <div className="mt-5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold tracking-[.16em] text-zinc-500">PAST STREAKS</p>
              <h3 className="mt-1 text-base font-bold">{activeArchiveSearch ? "Search results" : "Archive & Past Streaks"}</h3>
            </div>
            <span className="text-[10px] tabular-nums text-zinc-500">{archiveEntries.length} shown</span>
          </div>

          {archiveEntries.length === 0 ? (
            <div className="surface-card mt-4 rounded-2xl p-7 text-center">
              <Archive size={23} className="mx-auto text-zinc-400" />
              <p className="mt-3 text-sm font-bold">{activeArchiveSearch ? "No public vows matched that search." : "No past public vows are in the archive yet."}</p>
              <p className="mt-1 text-xs text-zinc-500">Only posts their creators made public can appear here.</p>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {archiveEntries.map((entry) => <ProofCard key={entry.id} proof={entry} currentUserId={currentUserId} guest={guest} />)}
            </div>
          )}

          {archiveHasMore && (
            <button
              type="button"
              onClick={() => void runArchiveSearch(undefined, archiveOffset)}
              disabled={archiveBusy}
              className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#111315]/[0.10] bg-white text-xs font-semibold text-[#525866] transition hover:border-[#D95D39]/40 hover:text-[#D95D39] disabled:opacity-50"
            >
              {archiveBusy && <Loader2 size={14} className="animate-spin" />}
              Load more past vows
            </button>
          )}
        </div>
      )}
    </section>
  );
}

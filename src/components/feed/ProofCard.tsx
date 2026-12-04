"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { VouchButton } from "@/components/vouch-button";
import { StoryFlexModal } from "@/components/share/StoryFlexModal";
import { Flame, LockKeyhole, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";

export type ProofComment = {
  id: string;
  username: string;
  display_name: string;
  body: string;
  created_at: string;
};

export type ProofFeedItem = {
  id: string;
  squad_id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  rank_tier: string;
  current_streak: number;
  habit_title: string;
  image_path?: string | null;
  preview_image_path?: string | null;
  imageUrl?: string | null;
  xp_earned: number;
  proof_date: string;
  created_at: string;
  captured_at: string | null;
  capture_quality_passed: boolean;
  is_comeback?: boolean;
  is_public: boolean;
  caption: string;
  squad_name?: string | null;
  mission_tag?: string | null;
  respect_count: number;
  fire_count: number;
  lightning_count: number;
  reacted_respect: boolean;
  reacted_fire: boolean;
  reacted_lightning: boolean;
  comment_count: number;
  recent_comments: ProofComment[];
  vouch_count: number;
  peer_witnessed: boolean;
  locked?: boolean;
  sample?: boolean;
  sampleLabel?: string;
  sampleVisual?: "morning" | "study" | "run" | "reading";
  allowVouch?: boolean;
  vouched_by_me?: boolean;
};

function relativeTime(value: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h ago";
  if (seconds < 604800) return Math.floor(seconds / 86400) + "d ago";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(value));
}

function localTime(value: string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

const sampleLooks = {
  morning: {
    background: "linear-gradient(145deg, #30251c 0%, #9b6935 48%, #e4b86a 100%)",
    kicker: "EARLY HOURS",
    mark: "05:00",
    subtitle: "THE DAY STARTS BEFORE THE NOISE",
  },
  study: {
    background: "linear-gradient(145deg, #141b31 0%, #38527c 56%, #91a9c8 100%)",
    kicker: "FOCUS SESSION",
    mark: "10 / 10",
    subtitle: "ONE PAGE. ONE PROBLEM. ONE WIN.",
  },
  run: {
    background: "linear-gradient(145deg, #102c28 0%, #287468 52%, #92c4a4 100%)",
    kicker: "MORNING MILES",
    mark: "5 KM",
    subtitle: "PACE IS BUILT ONE STEP AT A TIME",
  },
  reading: {
    background: "linear-gradient(145deg, #2c202b 0%, #79506c 55%, #c69b9e 100%)",
    kicker: "QUIET PROGRESS",
    mark: "20 PAGES",
    subtitle: "SMALL INPUTS. BETTER QUESTIONS.",
  },
};

export function ProofCard({
  proof,
  currentUserId,
  squadStatus,
  guest = false,
}: {
  proof: ProofFeedItem;
  currentUserId: string;
  squadStatus?: string;
  guest?: boolean;
}) {
  const [counts, setCounts] = useState({
    respect: proof.respect_count ?? 0,
    fire: proof.fire_count ?? 0,
    lightning: proof.lightning_count ?? 0,
  });
  const [reacted, setReacted] = useState({
    respect: proof.reacted_respect ?? false,
    fire: proof.reacted_fire ?? false,
    lightning: proof.reacted_lightning ?? false,
  });
  const [comments, setComments] = useState<ProofComment[]>(proof.recent_comments ?? []);
  const [commentBody, setCommentBody] = useState("");
  const [commentOpen, setCommentOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [showBump, setShowBump] = useState(false);
  const [mounted, setMounted] = useState(false);
  const lastTouch = useRef(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const sample = Boolean(proof.sample);
  const ownProof = !sample && proof.user_id === currentUserId;
  const look = proof.sampleVisual ? sampleLooks[proof.sampleVisual] : sampleLooks.morning;

  async function react(type: "respect" | "fire" | "lightning") {
    if (sample || guest || busy || proof.locked) return;
    const previousCount = counts[type];
    const previousReacted = reacted[type];
    setBusy(true);
    setNotice("");
    setCounts((current) => ({ ...current, [type]: Math.max(0, current[type] + (previousReacted ? -1 : 1)) }));
    setReacted((current) => ({ ...current, [type]: !previousReacted }));
    try {
      const { data, error } = await createClient().rpc("toggle_proof_reaction", {
        p_proof_id: proof.id,
        p_reaction_type: type,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        setCounts((current) => ({ ...current, [type]: Number(row.reaction_count) || 0 }));
        setReacted((current) => ({ ...current, [type]: Boolean(row.reacted) }));
      }
    } catch {
      setCounts((current) => ({ ...current, [type]: previousCount }));
      setReacted((current) => ({ ...current, [type]: previousReacted }));
      setNotice("Reaction could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function doubleTap() {
    if (sample || guest || proof.locked) return;
    setShowBump(true);
    window.setTimeout(() => setShowBump(false), 850);
    void react("respect");
  }

  function handleTouchEnd() {
    const now = Date.now();
    if (now - lastTouch.current < 320) doubleTap();
    lastTouch.current = now;
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = commentBody.trim();
    if (sample || guest || !body || busy || proof.locked) return;
    setBusy(true);
    setNotice("");
    const { data, error } = await createClient().rpc("add_proof_comment", {
      p_proof_id: proof.id,
      p_body: body,
    });
    if (error) {
      setNotice("Comment could not be posted. Try again.");
    } else {
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        setComments((current) => [...current, {
          id: row.id,
          username: row.username,
          display_name: row.display_name,
          body: row.body,
          created_at: row.created_at,
        }].slice(-3));
        setCommentBody("");
      }
    }
    setBusy(false);
  }

  return (
    <article className="surface-card surface-card-hover overflow-hidden rounded-[24px] shadow-card-float">
      <div className="flex items-start gap-3 px-4 pb-3 pt-4 sm:px-5">
        <UserAvatar name={proof.display_name} username={proof.username} avatarUrl={proof.avatar_url} size={42} currentUser={ownProof} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="max-w-[65%] truncate text-[13px] font-extrabold text-[#111315]">{proof.display_name || proof.username}</p>
            <span className="rounded-full border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[9px] font-semibold text-zinc-300">{proof.rank_tier || "Initiate"}</span>
            {proof.peer_witnessed && <span className="rounded-full border border-sky-400/20 bg-sky-400/[0.07] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">PEER-WITNESSED</span>}
          </div>
          <p className="mt-0.5 truncate text-[10px] text-zinc-500">@{proof.username} · {sample ? "community example" : mounted ? relativeTime(proof.created_at) : " "}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="max-w-full truncate rounded-full border border-lime/15 bg-lime/[0.07] px-2.5 py-1 text-[10px] font-semibold text-lime">{proof.habit_title || "Daily vow"}</span>
            {proof.mission_tag && <span className="rounded-full border border-[#D95D39]/20 bg-[#D95D39]/[0.07] px-2 py-1 text-[9px] font-semibold text-[#A84123]">{proof.mission_tag}</span>}
            <span className={proof.is_public ? "rounded-full border border-sky-400/20 bg-sky-400/[0.07] px-2 py-1 text-[9px] font-bold text-[#15803D]" : "rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[9px] font-bold text-zinc-400"}>{proof.is_public ? "PUBLIC" : "SQUAD"}</span>
            {sample && <span className="rounded-full border border-amber/25 bg-amber/[0.08] px-2 py-1 text-[9px] font-bold text-amber">EXAMPLE POST</span>}
            {proof.is_comeback && <span className="rounded-full border border-[#D95D39]/25 bg-[#D95D39]/[0.09] px-2 py-1 text-[9px] font-bold text-[#A84123]">COMEBACK · +25 XP</span>}
          </div>
        </div>
      </div>

      <div
        className="group relative aspect-[4/5] overflow-hidden bg-[#09090B]"
        onDoubleClick={doubleTap}
        onTouchEnd={handleTouchEnd}
        aria-label={proof.locked ? "Locked squad proof preview" : "Proof photo"}
      >
        {sample ? (
          <div className="absolute inset-0 flex flex-col justify-between overflow-hidden p-6 sm:p-8" style={{ background: look.background }}>
            <div className="flex items-center justify-between text-[9px] font-black tracking-[.22em] text-white/75">
              <span>{look.kicker}</span>
              <Sparkles size={16} />
            </div>
            <div className="relative">
              <div className="absolute -left-5 -top-12 h-40 w-40 rounded-full border border-white/20" />
              <div className="absolute -left-1 -top-7 h-32 w-32 rounded-full border border-white/15" />
              <p className="relative text-5xl font-black tracking-[-.07em] text-white drop-shadow-lg sm:text-6xl">{look.mark}</p>
              <p className="relative mt-3 max-w-[230px] text-[9px] font-bold tracking-[.2em] text-white/75">{look.subtitle}</p>
            </div>
            <div className="flex items-end justify-between text-[9px] font-bold tracking-[.16em] text-white/80">
              <span>VOWLY COMMUNITY</span>
              <span>DAILY PRACTICE</span>
            </div>
          </div>
        ) : proof.imageUrl ? (
          <Image
            src={proof.imageUrl}
            alt={proof.locked ? "Blurred private squad proof preview" : proof.habit_title + " proof"}
            width={800}
            height={1000}
            unoptimized
            className={"h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.015] " + (proof.locked ? "scale-105 blur-2xl" : "")}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_30%,rgba(163,230,53,.12),transparent_55%),#09090B] text-zinc-600">
            <ShieldCheck size={38} />
            <span className="mt-3 text-[9px] font-bold tracking-[.2em]">{guest ? "PUBLIC CHECK-IN SUMMARY" : "PROOF IMAGE PRIVATE"}</span>
            {guest && <span className="mt-2 max-w-[220px] text-center text-[10px] leading-5 text-zinc-500">Members&apos; proof photos are kept in the app. This public preview shows the progress they chose to share.</span>}
          </div>
        )}

        {proof.locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30 px-5 text-center text-white">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/45 backdrop-blur-xl"><LockKeyhole size={19} /></span>
            <p className="mt-3 text-sm font-extrabold">Snap today&apos;s vow to unlock</p>
            <p className="mt-1 text-[10px] text-white/65">Your squad is showing up. Take your turn.</p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-4 pb-4 pt-14">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-white">
            <ShieldCheck size={13} className="text-lime" />
            {proof.capture_quality_passed ? "Verified Live" : "Check-in recorded"}
            {proof.captured_at && <span className="font-medium text-white/70">· {mounted ? localTime(proof.captured_at) : "--:--"}</span>}
          </div>
          {proof.caption && <p className="mt-1 line-clamp-2 text-xs font-medium text-white">{proof.caption}</p>}
        </div>

        {showBump && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <motion.span
              initial={{ opacity: 0, scale: 0.35, rotate: -18 }}
              animate={{ opacity: [0, 1, 0], scale: [0.35, 1.18, 1], rotate: [-18, 7, 0] }}
              transition={{ type: "spring", stiffness: 420, damping: 18, duration: 0.78 }}
              className="flex h-28 w-28 items-center justify-center rounded-full border border-lime/35 bg-lime/15 text-lime shadow-[0_0_70px_rgba(163,230,53,.28)] backdrop-blur-md"
            >
              <ShieldCheck size={62} strokeWidth={1.8} />
            </motion.span>
          </div>
        )}
      </div>

      <div className="px-4 pb-4 pt-3 sm:px-5">
        {!proof.locked && (
          guest ? (
            <div className="mt-1 rounded-xl border border-[#111315]/[0.08] bg-[#FAF9F6] p-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] text-[#525866]">
                <span>{counts.respect + counts.fire + counts.lightning} reactions</span>
                <span>{proof.comment_count} comments</span>
                <span>{proof.vouch_count} peer vouches</span>
              </div>
              <Link href="/auth" className="mt-3 flex min-h-10 items-center justify-center rounded-lg bg-[#D95D39] px-3 py-2 text-xs font-bold text-white">
                Sign in to support this member
              </Link>
            </div>
          ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={sample || busy}
                onClick={() => void react("respect")}
                className={"inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-50 " + (reacted.respect ? "border-lime/35 bg-lime/10 text-lime" : "border-white/10 bg-[#F2F0EB] text-[#4E545F] hover:border-lime/30")}
              >
                <span className="text-base">👏</span> Fist-bump <span className="font-mono text-[10px]">{counts.respect}</span>
              </button>
              <button type="button" onClick={() => setCommentOpen((value) => !value)} className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-zinc-500 hover:text-zinc-200">
                <MessageCircle size={14} /> {proof.comment_count + Math.max(0, comments.length - (proof.recent_comments?.length ?? 0))} comments
              </button>
            </div>
            {proof.allowVouch && !sample && <div className="mt-3"><VouchButton proofId={proof.id} initialCount={proof.vouch_count ?? 0} initiallyVouched={Boolean(proof.vouched_by_me)} isOwnProof={ownProof} /></div>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={sample || busy} onClick={() => void react("fire")} className={"rounded-full border px-3 py-1.5 text-[10px] font-semibold transition disabled:opacity-50 " + (reacted.fire ? "border-orange-400/35 bg-orange-400/10 text-orange-200" : "border-white/[0.08] bg-[#F2F0EB] text-[#4E545F]")}>🔥 Locked in <span className="ml-1 tabular-nums">{counts.fire}</span></button>
              <button type="button" disabled={sample || busy} onClick={() => void react("lightning")} className={"rounded-full border px-3 py-1.5 text-[10px] font-semibold transition disabled:opacity-50 " + (reacted.lightning ? "border-sky-400/35 bg-sky-400/10 text-sky-200" : "border-white/[0.08] bg-[#F2F0EB] text-[#4E545F]")}>⚡ Unstoppable <span className="ml-1 tabular-nums">{counts.lightning}</span></button>
              <button type="button" disabled={sample || busy} onClick={() => void react("respect")} className={"rounded-full border px-3 py-1.5 text-[10px] font-semibold transition disabled:opacity-50 " + (reacted.respect ? "border-lime/35 bg-lime/10 text-lime" : "border-white/[0.08] bg-[#F2F0EB] text-[#4E545F]")}>💪 Respect</button>
            </div>
            {(commentOpen || comments.length > 0) && (
              <div className="mt-4 border-t border-white/[0.06] pt-3">
                <div className="space-y-2">
                  {comments.map((comment) => (
                    <p key={comment.id} className="text-[11px] leading-5 text-zinc-400">
                      <span className="font-bold text-zinc-200">{comment.display_name || comment.username}</span> {comment.body}
                    </p>
                  ))}
                </div>
                {commentOpen && (
                  <form onSubmit={submitComment} className="mt-3 flex gap-2">
                    <input
                      value={commentBody}
                      onChange={(event) => setCommentBody(event.target.value.slice(0, 280))}
                      maxLength={280}
                      placeholder="Add some encouragement..."
                      aria-label="Write a comment"
                      className="min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[#F2F0EB] px-3 py-2.5 text-xs text-[#111315] outline-none placeholder:text-[#7E8591] focus:border-lime/40"
                    />
                    <button type="submit" disabled={!commentBody.trim() || busy || sample} className="rounded-xl bg-lime px-3 text-[10px] font-extrabold text-black disabled:opacity-40">Post</button>
                  </form>
                )}
              </div>
            )}
          </>
          )
        )}
        {ownProof && !sample && (
          <div className="mt-4">
            <StoryFlexModal
              proofId={proof.id}
              streak={proof.current_streak}
              habitTitle={proof.habit_title || "My daily habit"}
              squadName={proof.squad_name || "My VOWLY squad"}
              capturedAt={proof.captured_at}
              captureQualityPassed={proof.capture_quality_passed}
              squadStatus={squadStatus || "Squad check-in recorded"}
            />
          </div>
        )}
        {notice && <p role="status" className="mt-3 text-[10px] text-amber-300">{notice}</p>}
        {!sample && <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[9px] text-zinc-600">
          <span>{proof.current_streak} day{proof.current_streak === 1 ? "" : "s"} on record</span>
          <span className="inline-flex items-center gap-1"><Flame size={11} className="text-amber" /> +{proof.xp_earned} XP</span>
        </div>}
      </div>
    </article>
  );
}

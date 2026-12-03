"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Copy, Flame, LockKeyhole, Plus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { UserAvatar } from "@/components/ui/UserAvatar";

export type SquadStory = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  habitTitle: string;
  verifiedToday: boolean;
  proofId?: string;
  imageUrl?: string | null;
  capturedAt?: string | null;
  locked?: boolean;
  respectCount?: number;
  fireCount?: number;
  lightningCount?: number;
  reactedRespect?: boolean;
  reactedFire?: boolean;
  reactedLightning?: boolean;
};

function StoryReactions({ story }: { story: SquadStory }) {
  const [counts, setCounts] = useState({
    respect: story.respectCount ?? 0,
    fire: story.fireCount ?? 0,
    lightning: story.lightningCount ?? 0,
  });
  const [active, setActive] = useState<string[]>([
    ...(story.reactedRespect ? ["respect"] : []),
    ...(story.reactedFire ? ["fire"] : []),
    ...(story.reactedLightning ? ["lightning"] : []),
  ]);
  const [busy, setBusy] = useState(false);

  async function react(type: "respect" | "fire" | "lightning") {
    if (busy || !story.proofId) return;
    setBusy(true);
    const { data, error } = await createClient().rpc("toggle_proof_reaction", {
      p_proof_id: story.proofId,
      p_reaction_type: type,
    });
    const row = Array.isArray(data) ? data[0] : data;
    if (!error && row) {
      setCounts((value) => ({ ...value, [type]: Number(row.reaction_count) || 0 }));
      setActive((value) => row.reacted ? [...value.filter((item) => item !== type), type] : value.filter((item) => item !== type));
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap justify-center gap-2">
      <button type="button" disabled={busy} onClick={() => void react("respect")} className={"rounded-full border px-4 py-2 text-sm font-semibold " + (active.includes("respect") ? "border-lime/40 bg-lime/15 text-lime" : "border-white/15 bg-white/10 text-white")}>👏 {counts.respect}</button>
      <button type="button" disabled={busy} onClick={() => void react("fire")} className={"rounded-full border px-4 py-2 text-sm font-semibold " + (active.includes("fire") ? "border-orange-300/40 bg-orange-300/15 text-orange-100" : "border-white/15 bg-white/10 text-white")}>🔥 {counts.fire}</button>
      <button type="button" disabled={busy} onClick={() => void react("lightning")} className={"rounded-full border px-4 py-2 text-sm font-semibold " + (active.includes("lightning") ? "border-sky-300/40 bg-sky-300/15 text-sky-100" : "border-white/15 bg-white/10 text-white")}>⚡ {counts.lightning}</button>
    </div>
  );
}

export function SquadStories({
  stories,
  inviteCode,
  currentUserId,
}: {
  stories: SquadStory[];
  inviteCode: string;
  currentUserId: string;
}) {
  const [activeStory, setActiveStory] = useState<SquadStory | null>(null);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const inviteSlots = Math.max(0, 4 - stories.length);

  async function copyInvite() {
    const inviteUrl = window.location.origin + "/auth?invite=" + encodeURIComponent(inviteCode);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <section className="surface-card rounded-[24px] px-4 py-4 sm:px-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black tracking-[.2em] text-zinc-500">SQUAD PULSE</p>
            <p className="mt-1 text-xs text-zinc-400">The people keeping their word today</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/15 bg-lime/[0.06] px-2.5 py-1 text-[9px] font-bold text-lime"><Flame size={11} /> DAILY CHECK-INS</span>
        </div>

        <div className="mt-4 flex gap-4 overflow-x-auto pb-1">
          {stories.map((story) => {
            const isCurrent = story.userId === currentUserId;
            return (
              <button key={story.userId} type="button" onClick={() => setActiveStory(story)} className="flex w-[68px] shrink-0 flex-col items-center gap-2 text-center">
                <span className={(story.verifiedToday ? "story-ring shadow-[0_0_24px_rgba(163,230,53,.22)]" : "story-ring-pending") + " rounded-full transition"}>
                  <UserAvatar name={story.displayName} username={story.username} avatarUrl={story.avatarUrl} size={56} currentUser={isCurrent} />
                </span>
                <span className="w-full truncate text-[10px] font-semibold text-zinc-300">{isCurrent ? "You" : story.displayName}</span>
                <span className={"text-[8px] font-bold tracking-wider " + (story.verifiedToday ? "text-lime" : "text-amber")}>{story.verifiedToday ? "VERIFIED" : "PENDING"}</span>
              </button>
            );
          })}

          {Array.from({ length: inviteSlots }, (_, index) => (
            <button key={"invite-" + index} type="button" onClick={() => void copyInvite()} className="flex w-[68px] shrink-0 flex-col items-center gap-2 text-center">
              <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border border-dashed border-zinc-600 bg-white/[0.025] text-zinc-400 transition hover:border-lime hover:text-lime">
                {copied ? <Check size={21} /> : <Plus size={22} />}
              </span>
              <span className="text-[10px] font-semibold text-zinc-400">{copied ? "Copied" : "Invite"}</span>
              <span className="text-[8px] font-bold tracking-wider text-zinc-600">OPEN SLOT</span>
            </button>
          ))}
        </div>
        {copied && <p className="mt-2 inline-flex items-center gap-1.5 text-[10px] text-lime"><Copy size={11} /> Invite link copied</p>}
      </section>

      {activeStory && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95 px-3 py-5 backdrop-blur-xl">
          <div className="relative flex h-full max-h-[900px] w-full max-w-[520px] flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[#111114] shadow-2xl">
            <div className="absolute inset-x-4 top-3 z-30 h-1 overflow-hidden rounded-full bg-white/20"><div className="h-full w-full rounded-full bg-lime shadow-[0_0_12px_rgba(163,230,53,.7)]" /></div>
            <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-4">
              <div className="flex items-center gap-2.5">
                <span className={"rounded-full border-2 p-[2px] " + (activeStory.verifiedToday ? "border-lime" : "border-dashed border-amber")}>
                  <UserAvatar name={activeStory.displayName} username={activeStory.username} avatarUrl={activeStory.avatarUrl} size={34} currentUser={activeStory.userId === currentUserId} />
                </span>
                <div>
                  <p className="text-xs font-bold text-white">{activeStory.displayName}</p>
                  <p className="text-[10px] text-white/60">{activeStory.verifiedToday ? "Verified today" : "Still building today's streak"}</p>
                </div>
              </div>
              <button type="button" onClick={() => setActiveStory(null)} aria-label="Close story" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white"><X size={17} /></button>
            </div>

            {activeStory.imageUrl ? (
              <div className="relative min-h-0 flex-1 bg-black">
                <Image src={activeStory.imageUrl} alt="Squad member check-in" fill unoptimized sizes="520px" className={"object-cover " + (activeStory.locked ? "scale-105 blur-2xl" : "")} />
                {activeStory.locked && <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 px-8 text-center text-white"><LockKeyhole size={28} /><p className="mt-4 text-base font-extrabold">Complete today&apos;s vow to unlock</p><p className="mt-2 text-xs text-white/65">The original stays private until your own check-in is recorded.</p></div>}
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(163,230,53,.13),transparent_50%),#09090B] px-8 text-center">
                {activeStory.verifiedToday ? <LockKeyhole size={30} className="text-lime" /> : <Flame size={30} className="text-amber" />}
                <p className="mt-4 text-base font-bold">{activeStory.verifiedToday ? "Story preview unavailable" : "Today's check-in is still open"}</p>
                <p className="mt-2 text-xs text-zinc-500">{activeStory.habitTitle}</p>
              </div>
            )}

            <div className="relative z-10 border-t border-white/10 bg-[#111114] px-4 pb-5 pt-4">
              <p className="mb-3 text-center text-xs font-semibold text-zinc-300">{activeStory.habitTitle}</p>
              {activeStory.capturedAt && <p className="mb-3 text-center text-[10px] text-zinc-500">{mounted ? new Date(activeStory.capturedAt).toLocaleString() : " "}</p>}
              {activeStory.locked && <p className="mb-3 text-center text-[10px] text-amber-200">Complete today&apos;s vow to unlock</p>}
              {activeStory.proofId && !activeStory.locked && <StoryReactions story={activeStory} />}
              {!activeStory.verifiedToday && <p className="text-center text-[10px] text-zinc-500">A little consistency goes a long way.</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Compass, Eye, EyeOff, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Category = "Study & Exams" | "5AM Club" | "Fitness" | "Builders";

export function NudgeButton({ recipientId }: { recipientId: string }) {
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  async function nudge() {
    if (busy) return;
    setBusy(true);
    setError("");
    setToast("");
    const { error: rpcError } = await createClient().rpc("nudge_squadmate", {
      p_recipient_id: recipientId,
    });
    setBusy(false);
    if (rpcError) {
      setError(rpcError.message || "Could not send this nudge.");
      return;
    }
    setToast("Nudged teammate");
    window.setTimeout(() => setToast(""), 2200);
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        disabled={busy}
        onClick={nudge}
        className="inline-flex items-center gap-1 rounded-lg border border-amber/25 bg-amber/10 px-2.5 py-1.5 text-[10px] font-bold text-amber transition active:scale-95 disabled:opacity-50"
      >
        <Zap size={12} />
        {busy ? "Sending..." : "Nudge"}
      </button>
      {toast && <p role="status" className="mt-1 text-[10px] font-semibold text-lime">{toast}</p>}
      {error && <p role="alert" className="mt-1 max-w-40 text-[10px] text-red-300">{error}</p>}
    </div>
  );
}

export function NudgeAlertBanner({
  nudgeId,
  teammateName,
}: {
  nudgeId: string;
  teammateName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(true);

  async function openProof() {
    if (busy) return;
    setBusy(true);
    await createClient().rpc("mark_squad_nudge_read", { p_nudge_id: nudgeId });
    router.push("/verify");
  }

  async function dismiss() {
    if (busy) return;
    setBusy(true);
    await createClient().rpc("mark_squad_nudge_read", { p_nudge_id: nudgeId });
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <section className="surface-card mb-5 flex flex-col gap-3 rounded-2xl border-amber/25 bg-[linear-gradient(135deg,rgba(245,158,11,.08),transparent_68%),#111114] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-bold text-amber">⚡ {teammateName} nudged you</p>
        <p className="mt-1 text-xs leading-5 text-zinc-300">Check in before midnight to protect the squad streak.</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={openProof}
          disabled={busy}
          className="btn-primary rounded-xl px-3 py-2.5 text-xs disabled:opacity-50"
        >
          Snap Proof Now
        </button>
        <button
          type="button"
          onClick={dismiss}
          disabled={busy}
          aria-label="Dismiss nudge"
          className="rounded-xl border border-zinc-700 px-3 py-2.5 text-xs text-zinc-400 disabled:opacity-50"
        >
          Dismiss
        </button>
      </div>
    </section>
  );
}

export function SquadDiscoveryControls({
  squadId,
  initiallyPublic,
  initialCategory,
}: {
  squadId: string;
  initiallyPublic: boolean;
  initialCategory: Category;
}) {
  const [isPublic, setIsPublic] = useState(initiallyPublic);
  const [category, setCategory] = useState<Category>(initialCategory);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save(nextPublic = isPublic, nextCategory = category) {
    setBusy(true);
    setMessage("");
    const { error } = await createClient().rpc("set_squad_discovery", {
      p_squad_id: squadId,
      p_is_public: nextPublic,
      p_category: nextCategory,
    });
    setBusy(false);
    if (error) {
      setMessage(error.message || "Could not update discovery settings.");
      return;
    }
    setIsPublic(nextPublic);
    setCategory(nextCategory);
    setMessage(nextPublic ? "Your squad is listed in Open Squads." : "Your squad is private.");
  }

  return (
    <div className="mt-4 rounded-xl border border-zinc-800 bg-ink/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {isPublic ? <Eye size={15} className="text-lime" /> : <EyeOff size={15} className="text-zinc-500" />}
          <div>
            <p className="text-xs font-semibold">Open Squads listing</p>
            <p className="mt-0.5 text-[10px] text-zinc-500">{isPublic ? "Anyone signed in can discover this squad." : "Only invite links can bring in new members."}</p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => save(!isPublic)}
          className="rounded-lg border border-lime/25 px-3 py-2 text-[10px] font-bold text-lime disabled:opacity-50"
        >
          {busy ? "Saving..." : isPublic ? "Make private" : "Publish squad"}
        </button>
      </div>
      <label className="mt-3 flex items-center justify-between gap-3 text-[11px] text-zinc-400">
        Discovery category
        <select
          value={category}
          disabled={busy}
          onChange={(event) => {
            const next = event.target.value as Category;
            setCategory(next);
            void save(isPublic, next);
          }}
          className="rounded-lg border border-zinc-700 bg-[#111114] px-2 py-2 text-xs text-white"
        >
          <option>Study &amp; Exams</option>
          <option>5AM Club</option>
          <option>Fitness</option>
          <option>Builders</option>
        </select>
      </label>
      {message && <p role="status" className="mt-2 text-[10px] text-lime">{message}</p>}
    </div>
  );
}

export type OpenSquadEntry = {
  squad_id: string;
  squad_name: string;
  category: Category;
  squad_streak: number;
  member_count: number;
  duration_days: number;
  multiplier: number;
};

function JoinOpenSquadButton({ squadId, canJoin }: { squadId: string; canJoin: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function join() {
    if (!canJoin || busy) return;
    setBusy(true);
    setMessage("");
    const { error } = await createClient().rpc("join_open_squad", {
      p_squad_id: squadId,
      p_habit: "My daily habit",
    });
    setBusy(false);
    if (error) {
      setMessage(error.message || "Could not join this squad.");
      return;
    }
    setMessage("Joined squad. Opening your squad...");
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        disabled={!canJoin || busy}
        onClick={join}
        className="btn-primary w-full rounded-xl py-3 text-xs disabled:cursor-not-allowed disabled:border-zinc-700 disabled:bg-zinc-800 disabled:text-zinc-500"
      >
        {busy ? "Joining..." : canJoin ? "Join Squad" : "Already in a squad"}
      </button>
      {message && <p role="status" className="mt-2 text-[10px] text-zinc-400">{message}</p>}
    </div>
  );
}

export function OpenSquadsLobby({
  squads,
  canJoin,
}: {
  squads: OpenSquadEntry[];
  canJoin: boolean;
}) {
  return (
    <section className="mt-7">
      <div className="flex items-center gap-2 text-lime">
        <Compass size={17} />
        <p className="text-[10px] font-bold tracking-[.18em]">COMMUNITY DISCOVERY</p>
      </div>
      <h2 className="mt-2 text-xl font-black">Open Squads · Join in 1 Click</h2>
      <p className="mt-1 text-xs leading-5 text-zinc-500">Find a small active team with room for one more.</p>
      {squads.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-zinc-800 p-5">
          <p className="text-sm font-semibold">No open squads yet</p>
          <p className="mt-1 text-xs leading-5 text-zinc-500">Squads appear here after their owners publish them. Your squad stays private until its owner chooses to list it.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {squads.map((squad) => (
            <article key={squad.squad_id} className="surface-card rounded-2xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="rounded-full border border-lime/20 bg-lime/[0.07] px-2 py-1 text-[9px] font-bold text-lime">{squad.category}</span>
                  <h3 className="mt-3 truncate text-sm font-bold">{squad.squad_name}</h3>
                  <p className="mt-1 text-[10px] text-zinc-500">{squad.duration_days}-day squad · {Number(squad.multiplier).toFixed(1)}x multiplier</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xl font-black text-amber">{squad.squad_streak}</p>
                  <p className="text-[9px] text-zinc-500">day streak</p>
                </div>
              </div>
              <div className="my-4 flex items-center justify-between border-y border-zinc-800 py-3">
                <p className="text-xs font-semibold">{squad.member_count}/4 members</p>
                <p className="text-[10px] font-semibold text-lime">{4 - squad.member_count} open {4 - squad.member_count === 1 ? "spot" : "spots"}</p>
              </div>
              <JoinOpenSquadButton squadId={squad.squad_id} canJoin={canJoin} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

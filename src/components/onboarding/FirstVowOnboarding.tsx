"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, Check, Copy, Link2, LoaderCircle, ShieldCheck } from "lucide-react";
import { createSquadAction } from "@/app/actions";

const suggestions = ["Morning Deep Work", "Study 1 Hour", "Daily Workout", "Read 20 Pages"];

function CreateVowButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#047857] bg-[#10B981] px-4 py-3 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(16,185,129,0.16)] transition hover:brightness-[1.03] active:translate-y-[2px] active:border-b disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowRight size={17} />}
      {pending ? "Creating your vow..." : "Create My Vow & Get Invite Link"}
    </button>
  );
}

export function QuickStartVowCard({ initialHabit = "" }: { initialHabit?: string }) {
  const [habit, setHabit] = useState(initialHabit);
  return (
    <section className="surface-card overflow-hidden rounded-[26px] border border-zinc-200/80 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      <div className="relative overflow-hidden border-b border-zinc-200/70 bg-[radial-gradient(ellipse_at_100%_0%,rgba(16,185,129,.13),transparent_55%),#FFFFFF] px-5 py-6 sm:px-7">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[9px] font-bold tracking-[0.17em] text-emerald-700">YOUR FIRST VOW</p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[9px] font-bold text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> 15 SECOND QUICK START
          </span>
        </div>
        <h2 className="mt-3 font-display text-2xl font-semibold tracking-[-0.045em] text-zinc-950 sm:text-3xl">Start with one promise.</h2>
        <p className="mt-2 max-w-xl text-xs leading-6 text-zinc-600">Choose one small action you can return to every day. Your private squad and invite link are created together.</p>
      </div>
      <form action={createSquadAction} className="space-y-5 p-5 sm:p-7">
        <input type="hidden" name="name" value="My VOWLY Circle" />
        <input type="hidden" name="duration" value="30" />
        <input type="hidden" name="deadline" value="23" />
        <input type="hidden" name="missionTag" value="Consistency" />
        <input type="hidden" name="charterWeeklyTarget" value="6" />
        <input type="hidden" name="charterPromise" value="One person's bad day never erases everyone else's streak. We focus on bounce-back speed." />
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-[10px] font-bold text-white">01</span>
            <label htmlFor="first-vow-habit" className="text-xs font-bold text-zinc-900">What is your daily vow?</label>
          </div>
          <input
            id="first-vow-habit"
            name="habit"
            required
            minLength={3}
            maxLength={120}
            value={habit}
            onChange={(event) => setHabit(event.target.value)}
            placeholder="For example, Morning Deep Work"
            className="min-h-14 w-full rounded-xl border border-zinc-200 bg-[#FAFAFA] px-4 text-sm font-semibold text-zinc-950 outline-none transition placeholder:font-normal placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setHabit(suggestion)}
                aria-pressed={habit === suggestion}
                className={"min-h-9 rounded-full border px-3 py-1.5 text-[10px] font-semibold transition " + (habit === suggestion ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-zinc-200 bg-white text-zinc-600 hover:border-emerald-300 hover:text-emerald-800")}
              >
                {habit === suggestion ? <Check size={12} className="mr-1 inline" /> : null}
                {suggestion}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-semibold text-zinc-500">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-white">02</span>
          Create your private 2 to 4 person squad
        </div>
        <CreateVowButton />
        <p className="flex items-center justify-center gap-1.5 text-center text-[10px] leading-5 text-zinc-500">
          <ShieldCheck size={13} className="text-emerald-600" /> No public post is created. Your vow stays private unless you choose to share proof.
        </p>
      </form>
    </section>
  );
}

export function InviteLinkCard({
  inviteCode,
  squadName,
  memberCount,
}: {
  inviteCode: string;
  squadName: string;
  memberCount: number;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const inviteUrl = "https://vowly-ochre.vercel.app/invite/" + inviteCode.toUpperCase();

  async function copyInvite() {
    setError("");
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      setCopied(false);
      setError("Copy is unavailable in this browser. Select the invite link to copy it.");
    }
  }

  return (
    <section className="surface-card rounded-[22px] border border-emerald-200/80 bg-white p-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Link2 size={19} strokeWidth={1.75} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-zinc-950">Your private invite link is ready</h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700">{memberCount}/4 joined</span>
          </div>
          <p className="mt-1 text-[10px] text-zinc-500">Invite up to three people to {squadName}.</p>
          <p className="mt-3 break-all rounded-lg border border-zinc-200 bg-[#FAFAFA] px-3 py-2.5 font-mono text-[10px] leading-5 text-zinc-700">{inviteUrl}</p>
          <button type="button" onClick={() => void copyInvite()} className="btn-verified mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-[11px] font-bold">
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Invite Link Copied" : "Copy Invite Link"}
          </button>
          {error && <p role="status" className="mt-2 text-[10px] text-amber-700">{error}</p>}
          {copied && <p role="status" className="mt-2 text-[10px] font-semibold text-emerald-700">Share this link with the people you want beside you.</p>}
        </div>
      </div>
    </section>
  );
}

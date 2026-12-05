"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Pause, SlidersHorizontal, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function nextDateKey(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

type AdjustCommitmentSheetProps = {
  squadId: string;
  initialHabitTitle: string;
  initialScheduledDays: string[];
  isPaused: boolean;
  pauseResumeDate: string | null;
  totalVowsCompleted: number;
  bestStreakEver: number;
  today: string;
  showPausedBanner?: boolean;
};

export function AdjustCommitmentSheet(props: AdjustCommitmentSheetProps) {
  const resetKey = [
    props.squadId,
    props.initialHabitTitle,
    props.initialScheduledDays.join(","),
    props.isPaused ? "paused" : "active",
    props.pauseResumeDate ?? "",
  ].join(":");

  return <AdjustCommitmentSheetContent key={resetKey} {...props} />;
}

function AdjustCommitmentSheetContent({
  squadId,
  initialHabitTitle,
  initialScheduledDays,
  isPaused,
  pauseResumeDate,
  totalVowsCompleted,
  bestStreakEver,
  today,
  showPausedBanner = false,
}: AdjustCommitmentSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [habitTitle, setHabitTitle] = useState(initialHabitTitle);
  const [scheduledDays, setScheduledDays] = useState<string[]>(
    initialScheduledDays.length > 0 ? initialScheduledDays : [...DAYS],
  );
  const [paused, setPaused] = useState(isPaused);
  const [resumeDate, setResumeDate] = useState(pauseResumeDate ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [message]);

  function toggleDay(day: string) {
    setScheduledDays((current) => {
      if (current.includes(day)) return current.filter((value) => value !== day);
      return DAYS.filter((value) => current.includes(value) || value === day);
    });
  }

  async function saveGoal() {
    if (busy) return;
    if (habitTitle.trim().length < 3 || habitTitle.trim().length > 120) {
      setError("Your daily target must be between 3 and 120 characters.");
      return;
    }
    if (scheduledDays.length === 0) {
      setError("Choose at least one scheduled day.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const { error: rpcError } = await createClient().rpc("update_flexible_commitment", {
        p_squad_id: squadId,
        p_habit_title: habitTitle.trim(),
        p_scheduled_days: scheduledDays,
      });
      if (rpcError) throw rpcError;
      setOpen(false);
      setMessage("Goal updated. Your earned progress is unchanged.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your goal could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  async function updatePause(nextPaused: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: rpcError } = await createClient().rpc("toggle_commitment_pause", {
        p_squad_id: squadId,
        p_pause: nextPaused,
        p_resume_date: nextPaused ? resumeDate || null : null,
      });
      if (rpcError) throw rpcError;
      setPaused(nextPaused);
      setOpen(false);
      setMessage(nextPaused ? "Commitment paused. Your progress is stored." : "Commitment resumed. Your schedule is active again.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your commitment state could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setError(""); }}
        aria-label="Adjust Goal or Pause"
        className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-white/[0.09] bg-[#0C0C0F] px-3 py-2 text-[10px] font-bold text-zinc-300 transition hover:border-lime/30 hover:text-lime"
      >
        <SlidersHorizontal size={15} strokeWidth={1.75} />
        <span>Adjust Goal / Pause</span>
      </button>

      {showPausedBanner && paused && (
        <section className="hardware-well mt-3 flex basis-full flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-3">
          <p className="min-w-0 flex-1 text-[10px] leading-5 text-zinc-300">
            Commitment Paused · Your <span className="font-mono font-bold tabular-nums text-lime">{totalVowsCompleted}</span> completed vows and <span className="font-mono font-bold tabular-nums text-lime">{bestStreakEver}</span>-day best streak are safely stored.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void updatePause(false)}
            className="tactile-button min-h-10 shrink-0 rounded-lg px-3 py-2 text-[10px] font-extrabold disabled:opacity-50"
          >
            <Check size={13} /> Resume Commitment
          </button>
        </section>
      )}

      {message && <p role="status" aria-live="polite" className="mt-2 text-[10px] text-lime">{message}</p>}

      {open && (
        <div
          className="fixed inset-0 z-[105] flex items-end justify-end bg-black/70 p-0 backdrop-blur-sm sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="adjust-commitment-title"
            className="h-[min(92svh,760px)] w-full max-w-xl overflow-y-auto rounded-t-[26px] border border-zinc-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-zinc-950 shadow-[0_20px_50px_rgba(0,0,0,.12)] sm:h-full sm:rounded-[26px]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="telemetry text-[9px] text-lime">FLEXIBLE COMMITMENT</p>
                <h2 id="adjust-commitment-title" className="mt-2 text-xl font-bold">Make the goal fit your life.</h2>
                <p className="mt-1 text-xs leading-5 text-zinc-400">Your history stays intact when your plan changes.</p>
              </div>
              <button
                type="button"
                aria-label="Close commitment settings"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#0C0C0F] text-zinc-400 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-6 space-y-5">
              <section className="space-y-3">
                <div>
                  <h3 className="text-sm font-bold">Change daily target</h3>
                  <p className="mt-1 text-[11px] leading-5 text-zinc-500">Change what counts as your daily vow.</p>
                </div>
                <input
                  value={habitTitle}
                  onChange={(event) => setHabitTitle(event.target.value.slice(0, 120))}
                  maxLength={120}
                  minLength={3}
                  placeholder="Your daily target"
                  className="min-h-11 w-full rounded-xl border border-white/[0.09] bg-[#0C0C0F] px-3.5 text-sm text-zinc-100 outline-none focus:border-lime/50"
                />
                <div>
                  <h3 className="text-sm font-bold">Scheduled days</h3>
                  <p className="mt-1 text-[11px] leading-5 text-zinc-500">Unselected days become scheduled rest. They do not break your streak.</p>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {DAYS.map((day) => {
                    const selected = scheduledDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDay(day)}
                        className={"min-h-10 rounded-lg border text-[10px] font-bold transition " + (selected ? "border-lime/35 bg-lime/[0.10] text-lime" : "border-white/[0.08] bg-[#0C0C0F] text-zinc-500")}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-zinc-500">{scheduledDays.length} of 7 days scheduled.</p>
                <button
                  type="button"
                  disabled={busy || scheduledDays.length === 0 || habitTitle.trim().length < 3}
                  onClick={() => void saveGoal()}
                  className="tactile-button flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold disabled:opacity-50"
                >
                  {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
                  Save Goal and Schedule
                </button>
              </section>

              <section className="border-t border-white/[0.08] pt-5">
                <div className="flex items-center gap-2">
                  <Pause size={15} className="text-zinc-400" />
                  <h3 className="text-sm font-bold">Temporarily pause commitment</h3>
                </div>
                <p className="mt-1 text-[11px] leading-5 text-zinc-500">Paused days are recorded separately from missed days.</p>
                {paused ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updatePause(false)}
                    className="tactile-button mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold disabled:opacity-50"
                  >
                    {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
                    Resume Commitment
                  </button>
                ) : (
                  <>
                    <label className="mt-4 block text-[11px] font-semibold text-zinc-300">
                      Optional auto-resume date
                      <input
                        type="date"
                        value={resumeDate}
                        min={nextDateKey(today)}
                        onChange={(event) => setResumeDate(event.target.value)}
                        className="mt-2 min-h-11 w-full rounded-xl border border-white/[0.09] bg-[#0C0C0F] px-3 text-xs text-zinc-100 outline-none focus:border-lime/50"
                      />
                    </label>
                    <p className="mt-2 text-[10px] text-zinc-500">Leave the date empty to resume manually.</p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void updatePause(true)}
                      className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.10] bg-[#0C0C0F] px-4 py-3 text-xs font-bold text-zinc-200 transition hover:border-lime/30 hover:text-lime disabled:opacity-50"
                    >
                      {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Pause size={15} />}
                      Pause Commitment
                    </button>
                  </>
                )}
              </section>
            </div>

            {error && <p role="alert" className="mt-5 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[11px] text-rose-200">{error}</p>}
          </section>
        </div>
      )}
    </>
  );
}

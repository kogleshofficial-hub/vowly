"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, LoaderCircle, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const ABSENCE_PRESETS = [
  "Missed today, back tomorrow",
  "Taking a rest day",
  "Need to adjust my schedule",
] as const;

type AbsencePreset = (typeof ABSENCE_PRESETS)[number];

export function AbsenceCheckInModal({
  squadId,
  disabled = false,
}: {
  squadId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 4200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  async function submitAbsence(preset: AbsencePreset) {
    if (busy || disabled) return;
    setBusy(true);
    setError("");
    try {
      const { data, error: rpcError } = await createClient().rpc("log_one_tap_absence", {
        p_squad_id: squadId,
        p_preset: preset,
      });
      if (rpcError) throw rpcError;
      if (!data || typeof data !== "object") {
        throw new Error("Your check-in could not be confirmed. Please retry.");
      }
      setOpen(false);
      setToast("Logged · Your historical progress is saved. See you tomorrow.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your absence could not be logged. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => { setOpen(true); setError(""); }}
        className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[#0C0C0F] px-3 py-2.5 text-[11px] font-semibold text-zinc-400 transition hover:border-sky-300/20 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <CalendarOff size={14} strokeWidth={1.75} />
        Can&apos;t complete today? Log a 1-tap absence
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="absence-checkin-title"
            className="w-full max-w-md rounded-t-[26px] border border-zinc-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-zinc-950 shadow-[0_20px_50px_rgba(0,0,0,.12)] sm:rounded-[26px]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="telemetry text-[9px] text-emerald-700">HONEST CHECK-IN</p>
                <h2 id="absence-checkin-title" className="mt-2 text-lg font-bold">Today did not go to plan.</h2>
                <p className="mt-1 text-xs leading-5 text-zinc-400">Choose one. No explanation is needed.</p>
              </div>
              <button
                type="button"
                aria-label="Close absence check-in"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#0C0C0F] text-zinc-400 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 space-y-2">
              {ABSENCE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={busy}
                  onClick={() => void submitAbsence(preset)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0C0C0F] px-4 py-3 text-left text-xs font-semibold text-zinc-200 transition hover:border-sky-300/35 hover:bg-sky-300/[0.06] disabled:cursor-wait disabled:opacity-55"
                >
                  <span>{preset}</span>
                  {busy ? <LoaderCircle size={15} className="shrink-0 animate-spin text-emerald-700" /> : <span className="h-2 w-2 shrink-0 rounded-full bg-sky-300/70" />}
                </button>
              ))}
            </div>

            {error && <p role="alert" className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[11px] text-rose-200">{error}</p>}
            <p className="mt-4 text-center text-[10px] leading-5 text-zinc-500">Your lifetime vows and best streak remain saved.</p>
          </section>
        </div>
      )}

      {toast && (
        <p role="status" aria-live="polite" className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-[115] w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 rounded-xl border border-sky-300/20 bg-[#141418] px-4 py-3 text-center text-[11px] font-semibold text-emerald-800 shadow-2xl md:bottom-6">
          {toast}
        </p>
      )}
    </>
  );
}

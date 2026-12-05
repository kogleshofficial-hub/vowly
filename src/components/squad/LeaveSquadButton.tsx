"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function LeaveSquadButton({ squadName }: { squadName: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function leaveSquad() {
    if (busy) return;
    setBusy(true);
    setError("");
    const { error: leaveError } = await createClient().rpc("leave_current_squad");
    if (leaveError) {
      setError(leaveError.message);
      setBusy(false);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0C0C0F] p-3">
      {!confirming ? (
        <button type="button" onClick={() => setConfirming(true)}
          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/[0.10] px-3 py-2 text-[10px] font-semibold text-zinc-400">
          <LogOut size={13} /> Leave this squad
        </button>
      ) : (
        <>
          <p className="text-xs font-semibold text-zinc-200">Leave {squadName}?</p>
          <p className="mt-1 text-[10px] leading-5 text-zinc-500">
            Your personal proofs and progress stay saved. Remaining members keep the squad. No replacement member is added.
            If you are the owner, ownership moves to the longest-serving active member. An empty squad is archived.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setConfirming(false)} disabled={busy}
              className="rounded-lg border border-white/[0.10] px-3 py-2 text-[10px] font-semibold text-zinc-300 disabled:opacity-50">
              Stay in squad
            </button>
            <button type="button" onClick={() => void leaveSquad()} disabled={busy}
              className="rounded-lg bg-red-500/10 px-3 py-2 text-[10px] font-bold text-red-300 disabled:opacity-50">
              {busy ? "Leaving..." : "Confirm leave"}
            </button>
          </div>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-[10px] text-red-300">{error}</p>}
    </div>
  );
}

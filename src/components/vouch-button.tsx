"use client";

import { useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  proofId: string;
  initialCount: number;
  initiallyVouched: boolean;
  isOwnProof: boolean;
};

export function VouchButton({ proofId, initialCount, initiallyVouched, isOwnProof }: Props) {
  const [count, setCount] = useState(initialCount);
  const [vouched, setVouched] = useState(initiallyVouched);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function vouch() {
    if (busy || vouched || isOwnProof) return;
    setBusy(true);
    setError("");
    const { data, error: rpcError } = await createClient().rpc("vouch_proof", { p_proof_id: proofId });
    if (rpcError) {
      setError(rpcError.message || "Could not add your vouch.");
    } else {
      setVouched(true);
      setCount(typeof data === "number" ? data : count + 1);
    }
    setBusy(false);
  }

  return <div className="flex items-center gap-2">
    <button
      type="button"
      disabled={busy || vouched || isOwnProof}
      onClick={vouch}
      className="inline-flex items-center gap-1.5 rounded-lg border border-lime/20 bg-lime/[0.07] px-3 py-2 text-[11px] font-bold text-lime transition hover:bg-lime/[0.12] active:scale-95 disabled:cursor-default disabled:opacity-60"
    >
      {vouched ? <Check size={13} /> : <ShieldCheck size={13} />}
      {vouched ? "Vouched" : isOwnProof ? "Your proof" : busy ? "Vouching..." : "Vouch"}
    </button>
    <span className="text-[10px] text-zinc-500">{count} {count === 1 ? "vouch" : "vouches"}</span>
    {error && <span role="alert" className="text-[10px] text-red-300">{error}</span>}
  </div>;
}

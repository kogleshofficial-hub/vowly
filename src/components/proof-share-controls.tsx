"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Link2, ShieldOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  proofId: string;
  initialToken?: string | null;
  initiallyEnabled?: boolean;
};

export function ProofShareControls({ proofId, initialToken = null, initiallyEnabled = false }: Props) {
  const [token, setToken] = useState(initiallyEnabled ? initialToken : null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const url = token ? `${typeof window === "undefined" ? "" : window.location.origin}/share/${token}` : "";

  async function enable() {
    setBusy(true);
    setError("");
    try {
      const { data: nextToken, error: rpcError } = await createClient()
        .rpc("create_proof_share_link", { p_proof_id: proofId });
      if (rpcError) throw rpcError;
      if (typeof nextToken !== "string") throw new Error("The share service did not return a link token.");
      setToken(nextToken);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create a share link.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError("");
    try {
      const { data, error: rpcError } = await createClient()
        .rpc("disable_proof_share_link", { p_proof_id: proofId });
      if (rpcError) throw rpcError;
      if (data !== true) throw new Error("This share link could not be turned off.");
      setToken(null);
      setCopied(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not turn off the link.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard access is unavailable. Open the public card and copy its address.");
    }
  }

  return <div className="mt-4 space-y-2">
    {!token ? (
      <button disabled={busy} onClick={enable} className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs disabled:opacity-50">
        <Link2 size={15} />{busy ? "Creating link…" : "Create public card link"}
      </button>
    ) : (
      <>
        <a href={url} target="_blank" rel="noreferrer" className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs">
          <ExternalLink size={15} /> Open public card
        </a>
        <div className="grid grid-cols-2 gap-2">
          <button disabled={busy} onClick={copy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] py-3 text-xs font-semibold transition hover:bg-white/[0.07]">
            {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy link"}
          </button>
          <button disabled={busy} onClick={disable} className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/30 py-3 text-xs font-semibold text-red-300">
            <ShieldOff size={14} />Turn off link
          </button>
        </div>
      </>
    )}
    {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
    {token && <p className="break-all text-[10px] text-zinc-600">{url}</p>}
  </div>;
}

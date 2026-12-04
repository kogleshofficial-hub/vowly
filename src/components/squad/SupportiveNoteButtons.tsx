"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Heart, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type SupportContext = "checked-in" | "comeback" | "pending";

const notes: Record<SupportContext, readonly string[]> = {
  "checked-in": [
    "One day at a time, let's finish strong",
    "Keeping your spot warm for today's check-in",
    "No stress about yesterday, lock in today",
  ],
  comeback: [
    "No stress about yesterday, lock in today",
    "One day at a time, let's finish strong",
    "Keeping your spot warm for today's check-in",
  ],
  pending: [
    "Keeping your spot warm for today's check-in",
    "One day at a time, let's finish strong",
    "No stress about yesterday, lock in today",
  ],
};

export function SupportiveNoteButtons({
  squadId,
  recipientId,
  proofId,
  context = "pending",
}: {
  squadId: string;
  recipientId: string;
  proofId?: string;
  context?: SupportContext;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [customNote, setCustomNote] = useState("");
  const [customBusy, setCustomBusy] = useState(false);
  const [customSent, setCustomSent] = useState(false);

  async function send(message: string) {
    if (busy || sent) return;
    setBusy(true);
    setError("");
    const { error: rpcError } = await createClient().rpc("send_squad_encouragement", {
      p_squad_id: squadId,
      p_recipient_id: recipientId,
      p_message: message,
    });
    if (rpcError) {
      setError("A note could not be sent right now.");
      setBusy(false);
      return;
    }
    setSent(true);
    setBusy(false);
    router.refresh();
  }

  async function sendCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = customNote.trim();
    if (!proofId || !body || customBusy) return;
    setCustomBusy(true);
    setError("");
    const { error: commentError } = await createClient().rpc("add_proof_comment", {
      p_proof_id: proofId,
      p_body: body,
    });
    if (commentError) {
      setError("Your note could not be posted. Try again.");
      setCustomBusy(false);
      return;
    }
    setCustomNote("");
    setCustomSent(true);
    setCustomBusy(false);
    router.refresh();
  }

  return (
    <div className="mt-2 w-full rounded-2xl border border-[#111315]/[0.08] bg-white p-3 shadow-[0_1px_2px_rgba(17,19,21,.04),0_8px_24px_-12px_rgba(17,19,21,.08)]">
      <p className="flex items-center gap-1.5 text-[9px] font-bold tracking-[.12em] text-[#7E8591]"><Heart size={13} strokeWidth={1.75} /> A NOTE THAT FEELS HUMAN</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {notes[context].map((message) => (
          <button
            key={message}
            type="button"
            disabled={busy || sent}
            onClick={() => void send(message)}
            className="inline-flex min-h-9 items-center rounded-xl border border-[#111315]/[0.08] bg-[#FAF9F6] px-3 py-2 text-left text-[9px] font-semibold text-[#33383F] transition hover:border-[#D95D39]/35 hover:bg-[#F2F0EB] active:scale-[.98] disabled:opacity-50"
          >
            {message}
          </button>
        ))}
      </div>
      {sent && <p className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-[#15803D]"><Check size={12} /> Note sent. It will appear in the squad pulse.</p>}
      {proofId && (
        <form onSubmit={sendCustom} className="mt-3 flex gap-2 border-t border-[#111315]/[0.07] pt-3">
          <input value={customNote} onChange={(event) => setCustomNote(event.target.value.slice(0, 280))} maxLength={280} placeholder="Write a personal note..." aria-label="Write a personal note" className="min-w-0 flex-1 rounded-xl border border-[#111315]/[0.08] bg-[#FAF9F6] px-3 py-2.5 text-[10px] text-[#111315] outline-none placeholder:text-[#7E8591] focus:border-[#D95D39]/40" />
          <button type="submit" disabled={!customNote.trim() || customBusy} className="rounded-xl bg-[#D95D39] px-3 py-2 text-[10px] font-bold text-white disabled:opacity-40">{customBusy ? "Sending" : "Send"}</button>
        </form>
      )}
      {customSent && <p className="mt-2 text-[9px] font-semibold text-[#15803D]">Your note was added to this proof.</p>}
      {error && <p role="alert" className="mt-2 text-[9px] text-[#A84123]">{error}</p>}
    </div>
  );
}

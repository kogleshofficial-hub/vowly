"use client";

import { useState } from "react";
import { Heart, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const notes = [
  { message: "No stress about yesterday, lock in today", label: "No stress" },
  { message: "Keeping your spot warm for today's check-in", label: "Your spot is here" },
  { message: "One day at a time, let's finish strong", label: "Finish strong" },
] as const;

export function SupportiveNoteButtons({
  squadId,
  recipientId,
}: {
  squadId: string;
  recipientId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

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
  }

  return (
    <div className="mt-2 w-full rounded-xl border border-[#D95D39]/15 bg-[#FAF9F6] p-2.5">
      <p className="flex items-center gap-1.5 text-[9px] font-bold text-[#A84123]"><Heart size={12} strokeWidth={1.75} /> SEND SUPPORT</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {notes.map((note) => (
          <button
            key={note.message}
            type="button"
            disabled={busy || sent}
            onClick={() => void send(note.message)}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#111315]/[0.08] bg-white px-2.5 py-1.5 text-[9px] font-semibold text-[#33383F] disabled:opacity-50"
          >
            <Send size={10} strokeWidth={1.75} /> {note.label}
          </button>
        ))}
      </div>
      {sent && <p className="mt-2 text-[9px] font-semibold text-[#277448]">Supportive note sent.</p>}
      {error && <p role="alert" className="mt-2 text-[9px] text-[#A84123]">{error}</p>}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Heart, Send } from "lucide-react";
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
  const router = useRouter();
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
    router.refresh();
  }

  return (
    <div className="mt-2 w-full rounded-2xl border border-[#111315]/[0.08] bg-white p-3 shadow-[0_1px_2px_rgba(17,19,21,.04),0_8px_24px_-12px_rgba(17,19,21,.08)]">
      <p className="flex items-center gap-1.5 text-[9px] font-bold tracking-[.12em] text-[#7E8591]"><Heart size={13} strokeWidth={1.75} /> A NOTE THAT FEELS HUMAN</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {notes.map((note) => (
          <button
            key={note.message}
            type="button"
            disabled={busy || sent}
            onClick={() => void send(note.message)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#111315]/[0.08] bg-[#FAF9F6] px-3 py-2 text-[10px] font-semibold text-[#33383F] transition hover:border-[#D95D39]/35 hover:bg-[#F2F0EB] active:scale-[.98] disabled:opacity-50"
          >
            <Send size={10} strokeWidth={1.75} /> {note.label}
          </button>
        ))}
      </div>
      {sent && <p className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-[#15803D]"><Check size={12} /> Note sent. It will appear in the squad pulse.</p>}
      {error && <p role="alert" className="mt-2 text-[9px] text-[#A84123]">{error}</p>}
    </div>
  );
}

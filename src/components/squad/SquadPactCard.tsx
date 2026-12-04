"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type PactMember = {
  userId: string;
  name: string;
  habit: string;
  agreed: boolean;
};

type Props = {
  squadId: string;
  squadName: string;
  durationDays: number;
  weeklyTarget: number;
  promise: string;
  members: PactMember[];
  currentUserSigned: boolean;
};

export function SquadPactCard({
  squadId,
  squadName,
  durationDays,
  weeklyTarget,
  promise,
  members,
  currentUserSigned,
}: Props) {
  const router = useRouter();
  const [signed, setSigned] = useState(currentUserSigned);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signPact() {
    if (busy || signed) return;
    setBusy(true);
    setError("");
    const { error: rpcError } = await createClient().rpc("sign_squad_pact", { p_squad_id: squadId });
    if (rpcError) {
      setError("Your Pact signature could not be saved. Please try again.");
      setBusy(false);
      return;
    }
    setSigned(true);
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="rounded-[22px] border border-[#D95D39]/20 bg-[#FAF9F6] p-4 text-[#111315] shadow-[0_8px_28px_rgba(17,19,21,.04)] sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D95D39]/[0.09] text-[#D95D39]">
          <ShieldCheck size={20} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold tracking-[.16em] text-[#A84123]">THE SQUAD COMMITMENT AGREEMENT</p>
          <h2 className="mt-1 text-base font-extrabold">{squadName} Pact</h2>
          <p className="mt-1 text-[11px] text-[#525866]">{durationDays} days · {weeklyTarget} of 7 days each week</p>
        </div>
        {signed && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E9F4E8] px-2 py-1 text-[9px] font-bold text-[#277448]"><Check size={11} /> Signed</span>}
      </div>
      <blockquote className="mt-4 rounded-xl border border-[#111315]/[0.07] bg-white px-4 py-3 text-xs leading-6 text-[#33383F]">
        “{promise}”
      </blockquote>
      <div className="mt-4">
        <p className="text-[9px] font-bold tracking-[.14em] text-[#868C98]">PERSONAL HABIT PROMISES</p>
        <div className="mt-2 space-y-2">
          {members.map((member) => (
            <div key={member.userId} className="flex items-center justify-between gap-3 rounded-xl border border-[#111315]/[0.06] bg-white px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-bold">{member.name}</p>
                <p className="mt-0.5 truncate text-[10px] text-[#525866]">{member.habit}</p>
              </div>
              <span className={"shrink-0 rounded-full px-2 py-1 text-[9px] font-bold " + (member.agreed ? "bg-[#E9F4E8] text-[#277448]" : "bg-[#F3F2EE] text-[#868C98]")}>
                {member.agreed ? "✓ Committed" : "Awaiting Pact"}
              </span>
            </div>
          ))}
        </div>
      </div>
      {!signed ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void signPact()}
          className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-4 py-3 text-xs font-extrabold text-white transition active:translate-y-[2px] active:border-b disabled:opacity-55"
        >
          {busy ? "Saving your commitment..." : "Sign & Commit to the Squad"}
        </button>
      ) : (
        <p className="mt-4 rounded-xl border border-[#277448]/15 bg-[#E9F4E8] px-3 py-2.5 text-center text-[10px] font-semibold text-[#277448]">
          Your Pact is signed. Keep your own promise and support the circle.
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-[10px] text-[#A84123]">{error}</p>}
    </section>
  );
}

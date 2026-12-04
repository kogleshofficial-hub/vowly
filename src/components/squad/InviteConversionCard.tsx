"use client";

import { useState } from "react";
import { Check, Copy, Send, Users } from "lucide-react";

type Props = {
  code: string;
  squadName: string;
  inviteOpens: number;
  inviteConversions: number;
  showMetrics: boolean;
};

export function InviteConversionCard({
  code,
  squadName,
  inviteOpens,
  inviteConversions,
  showMetrics,
}: Props) {
  const [copied, setCopied] = useState(false);
  const conversionRate = inviteOpens > 0
    ? Math.round((inviteConversions / inviteOpens) * 100)
    : 0;

  function inviteUrl() {
    return window.location.origin + "/invite/" + encodeURIComponent(code.toUpperCase());
  }

  function inviteMessage() {
    return "I saved you a place in " + squadName + " on VOWLY. We are building habits together, one day at a time. Join here: " + inviteUrl();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function share(service: "whatsapp" | "telegram") {
    const url = inviteUrl();
    const message = inviteMessage();
    const target = service === "whatsapp"
      ? "https://wa.me/?text=" + encodeURIComponent(message)
      : "https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent("Join my private VOWLY squad.");
    window.open(target, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="rounded-[22px] border border-[#111315]/[0.08] bg-[#FAF9F6] p-4 text-[#111315] shadow-[0_8px_28px_rgba(17,19,21,.04)] sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D95D39]/[0.09] text-[#D95D39]">
          <Users size={19} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold tracking-[.14em] text-[#A84123]">PRIVATE FRIEND INVITE</p>
          <h3 className="mt-1 text-sm font-extrabold">Invite friends you trust</h3>
          <p className="mt-1 text-[11px] leading-5 text-[#525866]">Your squad stays private. Only people with this link can request a place.</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#111315]/[0.08] bg-white px-3 py-2.5">
        <span className="truncate font-mono text-sm font-bold tracking-[.16em] text-[#111315]">{code}</span>
        <span className="shrink-0 text-[9px] font-semibold text-[#868C98]">4 PEOPLE MAX</span>
      </div>
      <button
        type="button"
        onClick={copyLink}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-4 py-3 text-xs font-extrabold text-white transition active:translate-y-[2px] active:border-b"
      >
        {copied ? <Check size={15} strokeWidth={1.75} /> : <Copy size={15} strokeWidth={1.75} />}
        {copied ? "Private link copied" : "Copy Private Invite Link"}
      </button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => share("whatsapp")} className="min-h-10 rounded-xl border border-[#111315]/[0.10] bg-white px-3 py-2 text-[11px] font-bold text-[#111315] hover:border-[#D95D39]/40">
          WhatsApp
        </button>
        <button type="button" onClick={() => share("telegram")} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#111315]/[0.10] bg-white px-3 py-2 text-[11px] font-bold text-[#111315] hover:border-[#D95D39]/40">
          <Send size={13} strokeWidth={1.75} /> Telegram
        </button>
      </div>
      {showMetrics && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#111315]/[0.08] pt-3">
          <p className="text-[10px] font-semibold text-[#525866]">Invite Conversion</p>
          <p className="font-mono text-[10px] font-bold tabular-nums text-[#A84123]">
            {inviteConversions} / {inviteOpens} opened · {conversionRate}%
          </p>
        </div>
      )}
    </section>
  );
}

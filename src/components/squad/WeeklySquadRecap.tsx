"use client";

import { useState } from "react";
import { Check, Download, ShieldCheck } from "lucide-react";

export type WeeklyRecapMember = { userId: string; name: string };
export type WeeklyRecapProof = { userId: string; proofDate: string; isComeback: boolean };

type Props = {
  squadName: string;
  days: { date: string; label: string }[];
  members: WeeklyRecapMember[];
  proofs: WeeklyRecapProof[];
  expectedVows: number;
  comebackCount: number;
};

export function WeeklySquadRecap({
  squadName,
  days,
  members,
  proofs,
  expectedVows,
  comebackCount,
}: Props) {
  const [notice, setNotice] = useState("");
  const checkedCount = proofs.length;
  const rate = expectedVows > 0 ? Math.round((checkedCount / expectedVows) * 100) : 0;
  const resilienceScore = checkedCount + comebackCount;
  const hasProof = (userId: string, date: string) => proofs.some((proof) => proof.userId === userId && proof.proofDate === date);
  const isComeback = (userId: string, date: string) => proofs.some((proof) => proof.userId === userId && proof.proofDate === date && proof.isComeback);

  async function copySummary() {
    const summary = squadName + " Weekly Squad Recap\n" +
      checkedCount + " / " + expectedVows + " vows completed · " + rate + "% follow-through\n" +
      comebackCount + " comebacks completed · Resilience Score " + resilienceScore;
    try {
      await navigator.clipboard.writeText(summary);
      setNotice("Recap summary copied.");
    } catch {
      setNotice("Clipboard is unavailable in this browser.");
    }
  }

  function downloadPng() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const context = canvas.getContext("2d");
    if (!context) {
      setNotice("PNG export is unavailable in this browser.");
      return;
    }
    context.fillStyle = "#FAF9F6";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#111315";
    context.font = "800 52px Arial";
    context.fillText("VOWLY · WEEKLY RECAP", 76, 118);
    context.fillStyle = "#D95D39";
    context.fillRect(76, 154, 928, 4);
    context.fillStyle = "#111315";
    context.font = "800 42px Arial";
    context.fillText(squadName.slice(0, 30), 76, 245);
    context.font = "700 32px Arial";
    context.fillText(checkedCount + " / " + expectedVows + " vows completed", 76, 330);
    context.fillStyle = "#277448";
    context.font = "800 68px Arial";
    context.fillText(rate + "%", 76, 430);
    context.fillStyle = "#525866";
    context.font = "24px Arial";
    context.fillText("SQUAD FOLLOW-THROUGH", 76, 475);
    context.fillStyle = "#D95D39";
    context.font = "800 46px Arial";
    context.fillText("+" + comebackCount + " COMEBACKS", 76, 570);
    context.fillStyle = "#111315";
    context.font = "700 30px Arial";
    context.fillText("RESILIENCE SCORE  " + resilienceScore, 76, 650);

    const left = 76;
    const top = 760;
    const cellW = 928 / Math.max(1, days.length);
    days.forEach((day, index) => {
      context.fillStyle = "#525866";
      context.font = "18px Arial";
      context.fillText(day.label, left + index * cellW + 5, top);
    });
    members.forEach((member, row) => {
      const y = top + 54 + row * 92;
      context.fillStyle = "#111315";
      context.font = "22px Arial";
      context.fillText(member.name.slice(0, 16), left, y + 24);
      days.forEach((day, col) => {
        const filled = hasProof(member.userId, day.date);
        context.beginPath();
        context.arc(left + 345 + col * 76, y + 16, 16, 0, Math.PI * 2);
        context.fillStyle = !filled ? "#E6E1D9" : isComeback(member.userId, day.date) ? "#D95D39" : "#277448";
        context.fill();
      });
    });
    context.fillStyle = "#868C98";
    context.font = "20px Arial";
    context.fillText("One person's bad day never becomes everyone else's reason to quit.", 76, 1284);

    canvas.toBlob((blob) => {
      if (!blob) {
        setNotice("PNG export could not be created.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "vowly-weekly-squad-recap.png";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Weekly recap PNG exported.");
    }, "image/png");
  }

  return (
    <section className="rounded-[22px] border border-[#111315]/[0.08] bg-[#FAF9F6] p-4 text-[#111315] shadow-[0_8px_28px_rgba(17,19,21,.04)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold tracking-[.14em] text-[#A84123]">SEVEN DAY VIEW</p>
          <h2 className="mt-1 text-base font-extrabold">Weekly Squad Recap</h2>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-[#E9F4E8] px-2.5 py-1.5 text-[9px] font-bold text-[#277448]"><ShieldCheck size={12} /> Score {resilienceScore}</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[#111315]/[0.07] bg-white p-3">
          <p className="text-[9px] font-bold tracking-[.1em] text-[#868C98]">VOWS COMPLETED</p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums">{checkedCount}<span className="text-sm text-[#868C98]"> / {expectedVows}</span></p>
        </div>
        <div className="rounded-xl border border-[#111315]/[0.07] bg-white p-3">
          <p className="text-[9px] font-bold tracking-[.1em] text-[#868C98]">FOLLOW-THROUGH</p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#277448]">{rate}%</p>
        </div>
      </div>
      <p className="mt-3 text-[10px] font-semibold text-[#A84123]">{comebackCount} comebacks completed · every return counts</p>
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[310px]">
          <div className="grid gap-1.5" style={{ gridTemplateColumns: "minmax(92px,1fr) repeat(7,minmax(24px,1fr))" }}>
            <span className="pb-1 text-[8px] font-bold text-[#868C98]">MEMBER</span>
            {days.map((day) => <span key={day.date} className="text-center text-[8px] font-bold text-[#868C98]">{day.label}</span>)}
            {members.map((member) => (
              <div key={member.userId} className="contents">
                <span className="truncate py-1.5 text-[9px] font-semibold text-[#33383F]">{member.name}</span>
                {days.map((day) => {
                  const filled = hasProof(member.userId, day.date);
                  const comeback = isComeback(member.userId, day.date);
                  return (
                    <span key={day.date} title={filled ? comeback ? "Comeback check-in" : "Vow completed" : "Rest day"} className={"mx-auto mt-1 flex h-4 w-4 items-center justify-center rounded-full " + (!filled ? "bg-[#E6E1D9]" : comeback ? "bg-[#D95D39]" : "bg-[#277448]")}>
                      {filled && <Check size={10} strokeWidth={2} className="text-white" />}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 text-[9px] font-semibold text-[#868C98]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#277448]" /> Vow kept</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#D95D39]" /> Comeback</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#E6E1D9]" /> Rest day</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={downloadPng} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-3 py-2 text-[10px] font-extrabold text-white"><Download size={13} /> Share PNG</button>
        <button type="button" onClick={() => void copySummary()} className="min-h-10 rounded-xl border border-[#111315]/[0.10] bg-white px-3 py-2 text-[10px] font-bold text-[#111315]">Copy summary</button>
      </div>
      {notice && <p role="status" className="mt-2 text-[9px] text-[#525866]">{notice}</p>}
    </section>
  );
}

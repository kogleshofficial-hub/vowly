"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, X } from "lucide-react";

export type WeeklyRecapStatusCode =
  | "completed"
  | "absence_checkin"
  | "paused"
  | "scheduled_rest"
  | "missed"
  | "pending";

export type WeeklyRecapStatus = {
  userId: string;
  date: string;
  status: WeeklyRecapStatusCode;
};

export type WeeklyRecapMember = {
  userId: string;
  name: string;
};

export type WeeklyRecapDay = {
  date: string;
  label: string;
};

const STATUS_LABELS: Record<WeeklyRecapStatusCode, string> = {
  completed: "Checked in",
  absence_checkin: "Absence check-in",
  paused: "Paused",
  scheduled_rest: "Scheduled rest",
  missed: "Missed scheduled day",
  pending: "No status yet",
};

function statusClasses(status: WeeklyRecapStatusCode): string {
  if (status === "completed") return "border-[#BEF264]/40 bg-[#BEF264]";
  if (status === "absence_checkin") return "border-[#1E293B] bg-[#38BDF8]";
  if (status === "paused" || status === "scheduled_rest") return "border-[#3F3F46] bg-[#27272A]";
  if (status === "missed") return "border-white/[0.14] bg-[#0C0C0F]";
  return "border-dashed border-white/[0.10] bg-[#141418]";
}

export function WeeklyRecapDrawer({
  squadName,
  days,
  members,
  statuses,
  comebackCount,
}: {
  squadName: string;
  days: WeeklyRecapDay[];
  members: WeeklyRecapMember[];
  statuses: WeeklyRecapStatus[];
  comebackCount: number;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const statusIndex = useMemo(
    () => new Map(statuses.map((item) => [item.userId + ":" + item.date, item.status])),
    [statuses],
  );
  const completedCount = statuses.filter((item) => item.status === "completed").length;
  const absenceCount = statuses.filter((item) => item.status === "absence_checkin").length;
  const missedCount = statuses.filter((item) => item.status === "missed").length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-white/[0.10] bg-[#141418] px-3 text-[10px] font-bold text-zinc-300 transition hover:border-[#BEF264]/40 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BEF264]"
      >
        <CalendarDays size={14} strokeWidth={1.75} />
        Weekly Recap
      </button>

      {open && (
        <div className="fixed inset-0 z-[80]">
          <button
            type="button"
            aria-label="Close weekly recap"
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full bg-black/70 backdrop-blur-sm"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="vowly-weekly-recap-title"
            className="absolute right-0 top-0 flex h-full w-full max-w-xl flex-col border-l border-zinc-200 bg-white shadow-[0_20px_60px_rgba(0,0,0,.12)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-5 sm:px-7">
              <div>
                <p className="text-[9px] font-bold tracking-[0.18em] text-[#BEF264]">PERSONAL REVIEW</p>
                <h2 id="vowly-weekly-recap-title" className="mt-1 text-xl font-bold text-white">Your weekly recap</h2>
                <p className="mt-1 text-xs text-zinc-500">{squadName} · Private to you</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close weekly recap"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.10] bg-[#141418] text-zinc-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-white/[0.07] bg-[#141418] p-3">
                  <p className="font-mono text-xl font-bold tabular-nums text-[#BEF264]">{completedCount}</p>
                  <p className="mt-1 text-[9px] text-zinc-500">Completed</p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#141418] p-3">
                  <p className="font-mono text-xl font-bold tabular-nums text-[#38BDF8]">{absenceCount}</p>
                  <p className="mt-1 text-[9px] text-zinc-500">Absence check-ins</p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#141418] p-3">
                  <p className="font-mono text-xl font-bold tabular-nums text-zinc-300">{missedCount}</p>
                  <p className="mt-1 text-[9px] text-zinc-500">Missed days</p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#141418] p-3">
                  <p className="font-mono text-xl font-bold tabular-nums text-zinc-300">{comebackCount}</p>
                  <p className="mt-1 text-[9px] text-zinc-500">Comebacks</p>
                </div>
              </div>

              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-xs font-bold text-white">Your commitment history</h3>
                  <p className="text-[9px] text-zinc-500">Personal view</p>
                </div>
                {members.length === 0 ? (
                  <p className="rounded-xl border border-white/[0.07] bg-[#141418] p-4 text-xs text-zinc-500">No personal commitment records to display.</p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#101014]">
                    <div className="min-w-[440px] p-3">
                      <div className="grid items-center gap-2" style={{ gridTemplateColumns: "minmax(104px,1fr) repeat(7,minmax(28px,1fr))" }}>
                        <span className="text-[8px] font-bold tracking-[0.12em] text-zinc-600">YOU</span>
                        {days.map((day) => (
                          <span key={day.date} title={day.date} className="text-center text-[8px] font-bold text-zinc-500">{day.label}</span>
                        ))}
                        {members.map((member) => (
                          <div key={member.userId} className="contents">
                            <span className="truncate py-2 pr-2 text-[10px] font-semibold text-zinc-300" title={member.name}>{member.name}</span>
                            {days.map((day) => {
                              const status = statusIndex.get(member.userId + ":" + day.date) ?? "pending";
                              const label = day.date + " · " + STATUS_LABELS[status];
                              return (
                                <span
                                  key={day.date}
                                  role="img"
                                  aria-label={member.name + ", " + label}
                                  title={member.name + " · " + label}
                                  className={"mx-auto h-4 w-4 rounded-[4px] border " + statusClasses(status)}
                                />
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-2 text-[9px] text-zinc-400">
                <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] bg-[#BEF264]" />Completed</span>
                <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-[#1E293B] bg-[#38BDF8]" />Absence check-in</span>
                <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-[#3F3F46] bg-[#27272A]" />Paused / scheduled rest</span>
                <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-white/[0.14] bg-[#0C0C0F]" />Missed</span>
              </div>

              <p className="mt-5 rounded-xl border border-white/[0.07] bg-[#141418] px-3 py-3 text-[10px] leading-5 text-zinc-500">
                Your detailed commitment history is private to you. Squad members do not see your missed days, rest days, or pause status.
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

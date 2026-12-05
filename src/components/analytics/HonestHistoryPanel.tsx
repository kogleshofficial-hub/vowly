"use client";

import { useState } from "react";

export type HonestHistoryStatus =
  | "completed"
  | "absence_checkin"
  | "paused"
  | "scheduled_rest"
  | "missed"
  | "pending"
  | "not_started";

export type HonestHistoryDay = {
  date: string;
  status: HonestHistoryStatus;
};

const STATUS_LABELS: Record<HonestHistoryStatus, string> = {
  completed: "Completed Vow",
  absence_checkin: "Absence / Rest Check-In",
  paused: "Paused",
  scheduled_rest: "Scheduled Off-Day",
  missed: "Missed",
  pending: "Not logged yet",
  not_started: "Before this commitment",
};

function statusClass(status: HonestHistoryStatus): string {
  if (status === "completed") return "border border-[#BEF264]/30 bg-[#BEF264]";
  if (status === "absence_checkin") return "border border-[#1E293B] bg-[#38BDF8]";
  if (status === "paused" || status === "scheduled_rest") return "border border-[#3F3F46] bg-[#27272A]";
  if (status === "missed") return "border border-white/[0.12] bg-[#0C0C0F]";
  return "border border-dashed border-white/[0.06] bg-[#141418]";
}

export function HonestHistoryHeatmap({
  days,
  compact = false,
}: {
  days: HonestHistoryDay[];
  compact?: boolean;
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const selectedDay = selectedDate
    ? days.find((day) => day.date === selectedDate) ?? null
    : null;

  return (
    <>
      <div
        className={
          compact
            ? "mt-4 grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1"
            : "mt-5 grid grid-flow-col grid-cols-[repeat(13,minmax(0,1fr))] grid-rows-7 gap-1.5"
        }
        aria-label="90-day honest consistency history"
      >
        {days.map((day) => {
          const label = day.date + " · " + STATUS_LABELS[day.status];
          const selected = selectedDate === day.date;
          return (
            <button
              key={day.date}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={selected}
              onClick={() => setSelectedDate((current) => current === day.date ? null : day.date)}
              className={
                "aspect-square min-w-0 rounded-[3px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BEF264] " +
                statusClass(day.status) +
                (selected ? " ring-2 ring-[#BEF264] ring-offset-1 ring-offset-[#141418]" : "")
              }
            />
          );
        })}
      </div>
      {selectedDay && (
        <p
          role="status"
          aria-live="polite"
          className="mt-2 rounded-lg border border-white/[0.07] bg-[#0C0C0F] px-2.5 py-2 text-[9px] leading-4 text-zinc-300"
        >
          {selectedDay.date} · {STATUS_LABELS[selectedDay.status]}
        </p>
      )}
    </>
  );
}

export function HonestHistoryLegend({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact
      ? "mt-3 flex flex-wrap gap-x-3 gap-y-2 text-[8px] text-zinc-400"
      : "mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[9px] text-zinc-400 sm:grid-cols-4"
    }>
      <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] bg-[#BEF264]" />Completed</span>
      <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-[#1E293B] bg-[#38BDF8]" />Absence Check-In</span>
      <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-[#3F3F46] bg-[#27272A]" />Paused / Off-Day</span>
      <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-white/[0.12] bg-[#0C0C0F]" />Missed</span>
    </div>
  );
}

export function HonestHistoryPanel({ days }: { days: HonestHistoryDay[] }) {
  const completed = days.filter((day) => day.status === "completed").length;

  return (
    <section className="surface-card rounded-2xl p-4 sm:p-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold">90-day honest history</h2>
          <p className="mt-1 text-[10px] text-zinc-500">Select any day to see its exact date and status.</p>
        </div>
        <p className="font-mono text-[10px] tabular-nums text-zinc-500">{completed} completed</p>
      </div>
      <HonestHistoryHeatmap days={days} />
      <HonestHistoryLegend />
      <p className="mt-4 border-t border-white/[0.07] pt-3 text-[9px] leading-5 text-zinc-500">
        Honest Streak Rule · Scheduled days define your active streak. Lifetime vows and best streak never reset.
      </p>
    </section>
  );
}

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

export function HonestHistoryPanel({ days }: { days: HonestHistoryDay[] }) {
  const completed = days.filter((day) => day.status === "completed").length;

  return (
    <section className="surface-card rounded-2xl p-4 sm:p-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold">90-day honest history</h2>
          <p className="mt-1 text-[10px] text-zinc-500">Each square shows what happened on that day.</p>
        </div>
        <p className="font-mono text-[10px] tabular-nums text-zinc-500">{completed} completed</p>
      </div>
      <div className="mt-5 grid grid-flow-col grid-cols-[repeat(13,minmax(0,1fr))] grid-rows-7 gap-1.5">
        {days.map((day) => (
          <span
            key={day.date}
            title={day.date + " · " + STATUS_LABELS[day.status]}
            aria-label={day.date + " · " + STATUS_LABELS[day.status]}
            className={"aspect-square min-w-0 rounded-[3px] " + statusClass(day.status)}
          />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[9px] text-zinc-400 sm:grid-cols-4">
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] bg-[#BEF264]" />Completed</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-[#1E293B] bg-[#38BDF8]" />Absence Check-In</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-[#3F3F46] bg-[#27272A]" />Paused / Off-Day</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] border border-white/[0.12] bg-[#0C0C0F]" />Missed</span>
      </div>
      <p className="mt-4 border-t border-white/[0.07] pt-3 text-[9px] leading-5 text-zinc-500">
        Honest Streak Rule · Scheduled days define your active streak. Lifetime vows and best streak never reset.
      </p>
    </section>
  );
}

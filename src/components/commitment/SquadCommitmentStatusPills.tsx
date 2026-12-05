type CommitmentStatus = {
  userId: string;
  displayName: string;
  statusCode: string;
};

const STATUS_PRESENTATION: Record<string, { label: string; className: string }> = {
  checked_in: { label: "CHECKED IN", className: "border-lime/25 bg-lime/[0.08] text-lime" },
  back_tomorrow: { label: "BACK TOMORROW", className: "border-sky-300/20 bg-sky-300/[0.07] text-sky-200" },
  rest_day: { label: "REST DAY", className: "border-sky-300/20 bg-sky-300/[0.07] text-sky-200" },
  paused: { label: "PAUSED", className: "border-zinc-700 bg-zinc-800/70 text-zinc-300" },
  scheduled_rest: { label: "SCHEDULED REST", className: "border-zinc-700 bg-zinc-800/70 text-zinc-400" },
  missed: { label: "MISSED", className: "border-white/[0.10] bg-[#0C0C0F] text-zinc-500" },
  ready: { label: "READY", className: "border-white/[0.08] bg-[#0C0C0F] text-zinc-500" },
};

export function SquadCommitmentStatusPills({ statuses }: { statuses: CommitmentStatus[] }) {
  if (statuses.length === 0) return null;
  return (
    <div className="mt-3 rounded-xl border border-white/[0.06] bg-[#0C0C0F] p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="telemetry text-[8px] text-zinc-500">TODAY · SQUAD STATUS</p>
        <span className="text-[8px] font-semibold text-zinc-600">{statuses.length} members</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {statuses.map((item) => {
          const presentation = STATUS_PRESENTATION[item.statusCode] ?? STATUS_PRESENTATION.ready;
          return (
            <span
              key={item.userId}
              title={item.displayName + " · " + presentation.label}
              className={"inline-flex min-h-7 items-center gap-2 rounded-full border px-2.5 py-1 text-[8px] font-bold " + presentation.className}
            >
              <span className="max-w-24 truncate text-zinc-300">{item.displayName}</span>
              <span>{presentation.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

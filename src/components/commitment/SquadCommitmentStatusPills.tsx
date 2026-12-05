type CommitmentStatus = {
  userId: string;
  displayName: string;
  statusLabel: string;
};

const STATUS_PRESENTATION: Record<string, { label: string; className: string }> = {
  "CHECKED IN": { label: "CHECKED IN", className: "border-lime/25 bg-lime/[0.08] text-lime" },
  "BACK TOMORROW": { label: "BACK TOMORROW", className: "border-sky-300/20 bg-sky-300/[0.07] text-sky-200" },
  "REST DAY": { label: "REST DAY", className: "border-zinc-700 bg-zinc-800/70 text-zinc-300" },
  PAUSED: { label: "PAUSED", className: "border-zinc-700 bg-zinc-800/70 text-zinc-300" },
};

export function SquadCommitmentStatusPills({ statuses }: { statuses: CommitmentStatus[] }) {
  const visibleStatuses = statuses.flatMap((item) => {
    const presentation = STATUS_PRESENTATION[item.statusLabel];
    return presentation ? [{ ...item, presentation }] : [];
  });
  if (visibleStatuses.length === 0) return null;

  return (
    <div className="mt-3 rounded-xl border border-white/[0.06] bg-[#0C0C0F] p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="telemetry text-[8px] text-zinc-500">TODAY · SQUAD STATUS</p>
        <span className="text-[8px] font-semibold text-zinc-600">{visibleStatuses.length} members</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {visibleStatuses.map((item) => (
          <span
            key={item.userId}
            title={item.displayName + " · " + item.presentation.label}
            className={"inline-flex min-h-7 items-center gap-2 rounded-full border px-2.5 py-1 text-[8px] font-bold " + item.presentation.className}
          >
            <span className="max-w-24 truncate text-zinc-300">{item.displayName}</span>
            <span>{item.presentation.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

type Status = "active" | "likely_closed" | "closed";

interface Props {
  score: number;
  status: Status;
}

const statusConfig: Record<Status, { label: string; classes: string; dot: string }> = {
  active: {
    label: "Active",
    classes: "bg-green-50 text-green-700 ring-green-600/20",
    dot: "bg-green-500",
  },
  likely_closed: {
    label: "Likely Closed",
    classes: "bg-yellow-50 text-yellow-700 ring-yellow-600/20",
    dot: "bg-yellow-500",
  },
  closed: {
    label: "Closed",
    classes: "bg-red-50 text-red-700 ring-red-600/20",
    dot: "bg-red-500",
  },
};

export default function ConfidenceBadge({ score, status }: Props) {
  const cfg = statusConfig[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cfg.classes}`}
      title={`Confidence: ${score}/100`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
      <span className="opacity-60">{score}</span>
    </span>
  );
}

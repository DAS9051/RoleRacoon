const sourceColors: Record<string, string> = {
  greenhouse: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  lever: "bg-blue-50 text-blue-700 ring-blue-600/20",
  workday: "bg-violet-50 text-violet-700 ring-violet-600/20",
  linkedin: "bg-sky-50 text-sky-700 ring-sky-600/20",
  indeed: "bg-orange-50 text-orange-700 ring-orange-600/20",
  seed: "bg-gray-50 text-gray-600 ring-gray-500/20",
};

const sourceLabels: Record<string, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  workday: "Workday",
  linkedin: "LinkedIn",
  indeed: "The Muse",
  seed: "Demo",
};

export default function SourceBadge({ source }: { source: string }) {
  const classes = sourceColors[source] ?? "bg-gray-50 text-gray-600 ring-gray-500/20";
  const label = sourceLabels[source] ?? source;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${classes}`}
    >
      {label}
    </span>
  );
}

const categoryConfig: Record<string, { label: string; classes: string }> = {
  swe: { label: "SWE", classes: "bg-raccoon-50 text-raccoon-700 ring-raccoon-600/20" },
  data: { label: "Data", classes: "bg-cyan-50 text-cyan-700 ring-cyan-600/20" },
  research: { label: "Research", classes: "bg-purple-50 text-purple-700 ring-purple-600/20" },
};

export default function CategoryBadge({ category }: { category: string }) {
  const cfg = categoryConfig[category] ?? {
    label: category,
    classes: "bg-gray-50 text-gray-600 ring-gray-500/20",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}

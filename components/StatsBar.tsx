interface Stats {
  active: number;
  likelyClosed: number;
  closed: number;
}

export default function StatsBar({ stats }: { stats: Stats }) {
  const total = stats.active + stats.likelyClosed + stats.closed;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard label="Total Listings" value={total} color="text-gray-700" />
      <StatCard label="Active" value={stats.active} color="text-green-600" />
      <StatCard label="Likely Closed" value={stats.likelyClosed} color="text-yellow-600" />
      <StatCard label="Closed" value={stats.closed} color="text-red-500" />
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold tabular-nums ${color}`}>{value.toLocaleString()}</p>
    </div>
  );
}

import { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import AdminControls from "@/components/AdminControls";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const [recentRuns, sourceConfigs] = await prisma.$transaction([
    prisma.scrapeRun.findMany({
      orderBy: { startedAt: "desc" },
      take: 20,
    }),
    prisma.sourceConfig.findMany({ orderBy: { source: "asc" } }),
  ]);

  const sourceHealth = await Promise.all(
    sourceConfigs.map(async (cfg) => {
      const lastRun = await prisma.scrapeRun.findFirst({
        where: { source: cfg.source },
        orderBy: { startedAt: "desc" },
      });
      return { ...cfg, lastRun };
    })
  );

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Admin</h1>
        <p className="mt-1 text-sm text-gray-500">
          Trigger scrapes, verification runs, and monitor source health.
        </p>
      </div>

      <AdminControls />

      {/* Source Health */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold text-gray-800">Source Health</h2>
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Source</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Enabled</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Rate Limit</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Last Run</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Last Status</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Fetched</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sourceHealth.map((s) => (
                <tr key={s.source} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900 capitalize">{s.source}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                        s.enabled
                          ? "bg-green-50 text-green-700"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {s.enabled ? "Enabled" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{s.rateLimitPerMin}/min</td>
                  <td className="px-4 py-3 text-gray-500">
                    {s.lastRun
                      ? new Date(s.lastRun.startedAt).toLocaleString("en-CA")
                      : "Never"}
                  </td>
                  <td className="px-4 py-3">
                    {s.lastRun ? (
                      <ScrapeStatusBadge status={s.lastRun.status} />
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {s.lastRun ? s.lastRun.jobsFetched : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {sourceHealth.some((s) => s.source !== "seed" && s.notes) && (
          <ul className="mt-2 space-y-0.5 text-xs text-gray-400">
            {sourceHealth
              .filter((s) => s.notes)
              .map((s) => (
                <li key={s.source}>
                  <span className="font-medium capitalize">{s.source}</span>: {s.notes}
                </li>
              ))}
          </ul>
        )}
      </section>

      {/* Recent Scrape Runs */}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-semibold text-gray-800">Recent Scrape Runs</h2>
        {recentRuns.length === 0 ? (
          <p className="text-sm text-gray-400">No scrape runs yet.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Source</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Status</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Started</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Duration</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Fetched</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Inserted</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Errors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentRuns.map((run) => {
                  const duration =
                    run.finishedAt && run.startedAt
                      ? Math.round(
                          (run.finishedAt.getTime() - run.startedAt.getTime()) / 1000
                        )
                      : null;
                  const errors = Array.isArray(run.errors) ? run.errors : [];
                  return (
                    <tr key={run.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900 capitalize">
                        {run.source}
                      </td>
                      <td className="px-4 py-3">
                        <ScrapeStatusBadge status={run.status} />
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {new Date(run.startedAt).toLocaleString("en-CA")}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {duration !== null ? `${duration}s` : "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{run.jobsFetched}</td>
                      <td className="px-4 py-3 text-gray-600">{run.jobsInserted}</td>
                      <td className="px-4 py-3 text-gray-500">
                        {errors.length > 0 ? (
                          <span className="text-red-600">{errors.length} error(s)</span>
                        ) : (
                          <span className="text-gray-400">None</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function ScrapeStatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    success: "bg-green-50 text-green-700",
    partial: "bg-yellow-50 text-yellow-700",
    failed: "bg-red-50 text-red-600",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
        colors[status] ?? "bg-gray-100 text-gray-600"
      }`}
    >
      {status}
    </span>
  );
}

import { Suspense } from "react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
import { JobsQuerySchema, postedWindowToDate } from "@/lib/validators/jobs";
import JobCard from "@/components/JobCard";
import StatsBar from "@/components/StatsBar";
import FilterSidebar from "@/components/FilterSidebar";
import Pagination from "@/components/Pagination";
import type { Prisma } from "@prisma/client";

interface PageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

function sp(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] : v ?? "";
}

async function getJobs(searchParams: Record<string, string | string[] | undefined>) {
  const raw = Object.fromEntries(
    Object.entries(searchParams).map(([k, v]) => [k, sp(v)])
  );

  const parsed = JobsQuerySchema.safeParse(raw);
  if (!parsed.success) return null;

  const {
    category,
    keywords,
    location,
    employmentType,
    postedWindow,
    includelikelyclosed,
    includeclosed,
    page,
    limit,
  } = parsed.data;

  const where: Prisma.JobWhereInput = {};

  const statuses: Array<"active" | "likely_closed" | "closed"> = ["active"];
  if (includelikelyclosed) statuses.push("likely_closed");
  if (includeclosed) statuses.push("closed");
  where.status = { in: statuses };

  if (category) where.category = category;
  if (location) where.location = { contains: location, mode: "insensitive" };

  if (employmentType) {
    const map: Record<string, string> = {
      remote: "Remote",
      hybrid: "Hybrid",
      "on-site": "On-site",
    };
    where.OR = [
      { location: { contains: map[employmentType], mode: "insensitive" } },
      { employmentType: { contains: map[employmentType], mode: "insensitive" } },
    ];
  }

  if (postedWindow) {
    const since = postedWindowToDate(postedWindow);
    if (since) where.postedAt = { gte: since };
  }

  if (keywords) {
    const kw = keywords.trim();
    where.AND = [
      {
        OR: [
          { title: { contains: kw, mode: "insensitive" } },
          { companyName: { contains: kw, mode: "insensitive" } },
          { description: { contains: kw, mode: "insensitive" } },
        ],
      },
    ];
  }

  const offset = (page - 1) * limit;

  const [total, jobs, activeCount, likelyClosedCount, closedCount] = await Promise.all([
    prisma.job.count({ where }),
    prisma.job.findMany({
      where,
      orderBy: [{ confidenceScore: "desc" }, { postedAt: "desc" }],
      skip: offset,
      take: limit,
    }),
    prisma.job.count({ where: { status: "active" } }),
    prisma.job.count({ where: { status: "likely_closed" } }),
    prisma.job.count({ where: { status: "closed" } }),
  ]);

  return {
    jobs,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    stats: { active: activeCount, likelyClosed: likelyClosedCount, closed: closedCount },
  };
}

export default async function HomePage({ searchParams }: PageProps) {
  const data = await getJobs(searchParams);

  if (!data) {
    return <p className="text-red-600">Invalid filters.</p>;
  }

  const { jobs, pagination, stats } = data;

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Toronto Tech Jobs</h1>
        <p className="mt-1 text-sm text-gray-500">
          SWE, Data & Research roles — ghost postings filtered out by default.
        </p>
      </div>

      {/* Stats */}
      <div className="mb-6">
        <StatsBar stats={stats} />
      </div>

      {/* Layout: sidebar + grid */}
      <div className="flex gap-6">
        {/* Sidebar */}
        <div className="w-56 shrink-0 hidden lg:block">
          <Suspense>
            <FilterSidebar />
          </Suspense>
        </div>

        {/* Job list */}
        <div className="min-w-0 flex-1">
          {/* Mobile filter (shown on sm/md) */}
          <div className="mb-4 lg:hidden">
            <Suspense>
              <FilterSidebar />
            </Suspense>
          </div>

          {jobs.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-1 xl:grid-cols-2">
                {jobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={{
                      ...job,
                      postedAt: job.postedAt?.toISOString() ?? null,
                      lastVerifiedAt: job.lastVerifiedAt?.toISOString() ?? null,
                      applyUrl: job.applyUrl ?? null,
                      employmentType: job.employmentType ?? null,
                    }}
                  />
                ))}
              </div>

              <div className="mt-6">
                <Suspense>
                  <Pagination
                    page={pagination.page}
                    pages={pagination.pages}
                    total={pagination.total}
                  />
                </Suspense>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
      <span className="text-4xl" aria-hidden>
        🦝
      </span>
      <h3 className="mt-3 text-lg font-semibold text-gray-700">No jobs found</h3>
      <p className="mt-1 text-sm text-gray-500">
        Try adjusting your filters or broadening the posted window.
      </p>
    </div>
  );
}

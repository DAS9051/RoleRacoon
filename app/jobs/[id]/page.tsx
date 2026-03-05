export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import ConfidenceBadge from "@/components/ConfidenceBadge";
import SourceBadge from "@/components/SourceBadge";
import CategoryBadge from "@/components/CategoryBadge";
import type { Metadata } from "next";

interface Props {
  params: { id: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await prisma.job.findUnique({
    where: { id: params.id },
    select: { title: true, companyName: true },
  });
  if (!job) return { title: "Job Not Found" };
  return { title: `${job.title} at ${job.companyName}` };
}

function fmt(date: Date | null): string {
  if (!date) return "—";
  return date.toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

const checkTypeLabels: Record<string, string> = {
  url_alive: "URL Liveness",
  apply_signal: "Apply Signal",
  deadline_parse: "Deadline",
  content_closed_phrase: "Closed Phrase Scan",
};

const checkResultColors: Record<string, string> = {
  pass: "bg-green-50 text-green-700",
  fail: "bg-red-50 text-red-600",
  uncertain: "bg-yellow-50 text-yellow-700",
};

export default async function JobDetailPage({ params }: Props) {
  const job = await prisma.job.findUnique({
    where: { id: params.id },
    include: {
      verificationLogs: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!job) notFound();

  return (
    <div className="max-w-3xl mx-auto">
      {/* Breadcrumb */}
      <nav className="mb-4 text-sm text-gray-500">
        <Link href="/" className="hover:text-raccoon-600">
          Jobs
        </Link>
        <span className="mx-2">/</span>
        <span className="text-gray-700 truncate">{job.title}</span>
      </nav>

      {/* Header card */}
      <div className="rounded-xl border bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{job.title}</h1>
            <p className="mt-1 text-base text-gray-600 font-medium">{job.companyName}</p>
            <p className="mt-0.5 text-sm text-gray-500">{job.location}</p>
          </div>
          <ConfidenceBadge score={job.confidenceScore} status={job.status} />
        </div>

        {/* Badge row */}
        <div className="mt-4 flex flex-wrap gap-2">
          <CategoryBadge category={job.category} />
          <SourceBadge source={job.source} />
          {job.employmentType && (
            <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-500/20">
              {job.employmentType}
            </span>
          )}
        </div>

        {/* Meta grid */}
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <MetaItem label="Posted" value={fmt(job.postedAt)} />
          <MetaItem label="First Seen" value={fmt(job.firstSeenAt)} />
          <MetaItem label="Last Verified" value={fmt(job.lastVerifiedAt)} />
          <MetaItem label="Confidence" value={`${job.confidenceScore}/100`} />
          <MetaItem label="Source ID" value={job.sourceJobId ?? "—"} />
          {job.applicationDeadline && (
            <MetaItem label="Deadline" value={fmt(job.applicationDeadline)} />
          )}
        </dl>

        {/* CTA buttons */}
        <div className="mt-6 flex flex-wrap gap-3">
          {job.applyUrl && job.status !== "closed" && (
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-raccoon-600 px-5 py-2 text-sm font-semibold text-white hover:bg-raccoon-700 transition-colors"
            >
              Apply Now
            </a>
          )}
          <a
            href={job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-gray-300 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            View Source Posting
          </a>
        </div>

        {/* Closed notice */}
        {job.status === "closed" && (
          <div className="mt-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
            This posting appears to be closed or no longer accepting applications.
          </div>
        )}
        {job.status === "likely_closed" && (
          <div className="mt-4 rounded-lg bg-yellow-50 border border-yellow-200 p-3 text-sm text-yellow-700">
            This posting may no longer be active. Verify on the source before applying.
          </div>
        )}
      </div>

      {/* Description */}
      {job.description && (
        <div className="mt-5 rounded-xl border bg-white p-6 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-gray-900">Job Description</h2>
          <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">
            {job.description}
          </div>
        </div>
      )}

      {/* Verification logs */}
      {job.verificationLogs.length > 0 && (
        <div className="mt-5 rounded-xl border bg-white p-6 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-gray-900">Verification History</h2>
          <div className="space-y-2">
            {job.verificationLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-sm"
              >
                <span
                  className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ${
                    checkResultColors[log.result] ?? "bg-gray-100 text-gray-600"
                  }`}
                >
                  {log.result}
                </span>
                <div className="min-w-0">
                  <span className="font-medium text-gray-700">
                    {checkTypeLabels[log.checkType] ?? log.checkType}
                  </span>
                  <span className="ml-2 text-gray-400 text-xs">
                    {new Date(log.createdAt).toLocaleString("en-CA")}
                  </span>
                  {log.details && typeof log.details === "object" && (
                    <pre className="mt-1 text-xs text-gray-500 overflow-x-auto">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</dt>
      <dd className="mt-0.5 text-sm text-gray-900 font-medium">{value}</dd>
    </div>
  );
}

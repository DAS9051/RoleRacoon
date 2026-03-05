import Link from "next/link";
import ConfidenceBadge from "./ConfidenceBadge";
import SourceBadge from "./SourceBadge";
import CategoryBadge from "./CategoryBadge";

interface Job {
  id: string;
  title: string;
  companyName: string;
  location: string;
  category: string;
  employmentType?: string | null;
  source: string;
  applyUrl?: string | null;
  postedAt?: string | null;
  status: "active" | "likely_closed" | "closed";
  confidenceScore: number;
  lastVerifiedAt?: string | null;
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function JobCard({ job }: { job: Job }) {
  const isClosed = job.status === "closed";

  return (
    <article
      className={`group relative rounded-xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md ${
        isClosed ? "opacity-60" : ""
      }`}
    >
      {/* Top row: title + badges */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={`/jobs/${job.id}`}
            className="text-base font-semibold text-gray-900 hover:text-raccoon-600 line-clamp-2 transition-colors"
          >
            {job.title}
          </Link>
          <p className="mt-0.5 text-sm text-gray-600">{job.companyName}</p>
        </div>
        <ConfidenceBadge score={job.confidenceScore} status={job.status} />
      </div>

      {/* Middle: location */}
      <div className="mt-3 flex items-center gap-1 text-sm text-gray-500">
        <svg
          className="h-3.5 w-3.5 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
          />
        </svg>
        <span className="truncate">{job.location}</span>
      </div>

      {/* Bottom row: badges + meta */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <CategoryBadge category={job.category} />
          <SourceBadge source={job.source} />
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-400">
          {job.postedAt && <span>Posted {relativeTime(job.postedAt)}</span>}
          {job.lastVerifiedAt && <span>Verified {relativeTime(job.lastVerifiedAt)}</span>}
        </div>
      </div>

      {/* Apply button */}
      {job.applyUrl && !isClosed && (
        <div className="mt-4">
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-raccoon-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-raccoon-700 transition-colors"
          >
            Apply
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
            </svg>
          </a>
        </div>
      )}
    </article>
  );
}

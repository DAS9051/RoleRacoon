export type JobCategory = "swe" | "data" | "research";

export interface ScrapedJob {
  title: string;
  companyName: string;
  location: string;
  category: JobCategory;
  employmentType?: string;
  source: string;
  sourceJobId?: string;
  sourceUrl: string;
  applyUrl?: string;
  description?: string;
  postedAt?: Date;
  applicationDeadline?: Date;
}

export interface ScrapeResult {
  source: string;
  jobs: ScrapedJob[];
  errors: string[];
}

export interface ScraperAdapter {
  name: string;
  scrape(options?: ScrapeOptions): Promise<ScrapeResult>;
}

export interface ScrapeOptions {
  /** Category to filter. If omitted, adapter should try all relevant categories. */
  category?: JobCategory;
  /** Max pages / results to fetch per run */
  maxPages?: number;
  /** Override user-agent */
  userAgent?: string;
}

/** Naïve keyword → category classifier used by adapters when ATS doesn't expose category */
export function classifyCategory(title: string, description?: string): JobCategory {
  const text = `${title} ${description ?? ""}`.toLowerCase();

  const researchKeywords = [
    "research scientist",
    "research engineer",
    "ml researcher",
    "research intern",
    "postdoc",
    "phd",
    "principal researcher",
  ];
  if (researchKeywords.some((kw) => text.includes(kw))) return "research";

  const dataKeywords = [
    "data scientist",
    "data engineer",
    "data analyst",
    "analytics engineer",
    "machine learning engineer",
    "ml engineer",
    "bi engineer",
    "business intelligence",
  ];
  if (dataKeywords.some((kw) => text.includes(kw))) return "data";

  return "swe";
}

/** Normalize a raw location string so Toronto metro variants are consistent */
export function normalizeLocation(raw: string): string {
  const lower = raw.toLowerCase();
  if (
    lower.includes("toronto") ||
    lower.includes("north york") ||
    lower.includes("scarborough") ||
    lower.includes("etobicoke")
  ) {
    return raw.trim();
  }
  // GTA satellites
  if (
    lower.includes("mississauga") ||
    lower.includes("brampton") ||
    lower.includes("markham") ||
    lower.includes("vaughan") ||
    lower.includes("oakville") ||
    lower.includes("burlington")
  ) {
    return raw.trim();
  }
  return raw.trim();
}

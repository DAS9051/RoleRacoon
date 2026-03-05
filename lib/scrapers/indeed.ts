/**
 * The Muse adapter — replaces Indeed (RSS fully blocked by Indeed).
 *
 * The Muse exposes a completely free public API at:
 *   https://www.themuse.com/api/public/jobs
 *
 * No API key or authentication required.
 * Includes jobs from Toronto specifically and remote-friendly roles
 * open to Canadian applicants.
 *
 * Docs: https://www.themuse.com/developers/api/v2
 */
import {
  ScraperAdapter,
  ScrapeOptions,
  ScrapeResult,
  ScrapedJob,
  classifyCategory,
  normalizeLocation,
} from "./types";

const MUSE_BASE = "https://www.themuse.com/api/public/jobs";

// The Muse category slugs that map to our job categories
const MUSE_CATEGORIES: Array<{ muse: string; our: "swe" | "data" | "research" | null }> = [
  { muse: "Software Engineer", our: "swe" },
  { muse: "Data Science", our: "data" },
  { muse: "Data Analytics", our: "data" },
  { muse: "IT", our: "swe" },
  { muse: "Design & UX", our: "swe" },
  { muse: "Engineering", our: "swe" },
];

// Locations to query — both Toronto-specific and remote-friendly
const MUSE_LOCATIONS = [
  "Toronto, Canada",
  "Flexible / Remote",
  "Canada",
];

interface MuseJob {
  id: number;
  name: string;
  company: { name: string };
  locations: Array<{ name: string }>;
  categories: Array<{ name: string }>;
  levels: Array<{ name: string }>;
  publication_date: string;
  refs: { landing_page: string };
  contents?: string;
}

interface MuseResponse {
  results: MuseJob[];
  total: number;
  page_count: number;
  page: number;
}

const CANADA_KEYWORDS = ["toronto", "canada", "ontario", "remote", "flexible"];

function isCanadaRelevant(locations: Array<{ name: string }>): boolean {
  return locations.some((l) =>
    CANADA_KEYWORDS.some((kw) => l.name.toLowerCase().includes(kw))
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class IndeedAdapter implements ScraperAdapter {
  // Keep the name "indeed" so SourceConfig and existing DB records still match
  name = "indeed";

  async scrape(options: ScrapeOptions = {}): Promise<ScrapeResult> {
    const userAgent = options.userAgent ?? process.env.SCRAPE_USER_AGENT ?? "RoleRaccoon/1.0";
    const results: ScrapedJob[] = [];
    const errors: string[] = [];
    const seenIds = new Set<number>();

    for (const location of MUSE_LOCATIONS) {
      for (const cat of MUSE_CATEGORIES) {
        // Skip categories not matching the requested filter
        if (options.category && cat.our && cat.our !== options.category) continue;

        let page = 0;
        let totalPages = 1;

        while (page < Math.min(totalPages, 3)) {
          try {
            const url = new URL(MUSE_BASE);
            url.searchParams.set("location", location);
            url.searchParams.set("category", cat.muse);
            url.searchParams.set("page", String(page));
            url.searchParams.set("descending", "true");

            const res = await fetch(url.toString(), {
              headers: { "User-Agent": userAgent },
              signal: AbortSignal.timeout(12_000),
            });

            if (!res.ok) {
              errors.push(`TheMuse ${location}/${cat.muse} p${page}: HTTP ${res.status}`);
              break;
            }

            const data: MuseResponse = await res.json();
            totalPages = data.page_count;

            for (const job of data.results) {
              if (seenIds.has(job.id)) continue;
              if (!isCanadaRelevant(job.locations)) continue;
              seenIds.add(job.id);

              const primaryLocation = job.locations[0]?.name ?? "Remote";
              const location = normalizeLocation(
                primaryLocation.includes("Flexible") ? "Remote / Flexible" : primaryLocation
              );

              const category = cat.our ?? classifyCategory(job.name, job.contents);
              if (options.category && category !== options.category) continue;

              const cleanDesc = job.contents
                ? job.contents
                    .replace(/<[^>]+>/g, " ")
                    .replace(/&amp;/g, "&")
                    .replace(/&nbsp;/g, " ")
                    .replace(/\s+/g, " ")
                    .trim()
                    .slice(0, 3000)
                : undefined;

              results.push({
                title: job.name,
                companyName: job.company.name,
                location,
                category,
                employmentType: job.levels[0]?.name,
                source: this.name,
                sourceJobId: String(job.id),
                sourceUrl: job.refs.landing_page,
                applyUrl: job.refs.landing_page,
                description: cleanDesc,
                postedAt: job.publication_date ? new Date(job.publication_date) : undefined,
              });
            }

            page++;
            await sleep(500);
          } catch (err) {
            errors.push(`TheMuse ${location}/${cat.muse}: ${(err as Error).message}`);
            break;
          }
        }

        await sleep(300);
      }
    }

    return { source: this.name, jobs: results, errors };
  }
}

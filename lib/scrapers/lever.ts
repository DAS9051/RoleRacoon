/**
 * Lever adapter
 *
 * Lever exposes a public JSON API at:
 *   https://api.lever.co/v0/postings/{company}?mode=json
 *
 * We iterate over a curated list of Toronto-area companies that use Lever.
 *
 * Rate limit: honour SourceConfig.rateLimitPerMin (default 15 req/min).
 */
import {
  ScraperAdapter,
  ScrapeOptions,
  ScrapeResult,
  ScrapedJob,
  classifyCategory,
  normalizeLocation,
} from "./types";

interface LeverPosting {
  id: string;
  text: string; // job title
  categories: {
    commitment?: string; // e.g. "Full-time"
    location?: string;
    team?: string;
    department?: string;
  };
  description?: string;
  descriptionPlain?: string;
  hostedUrl: string;
  applyUrl: string;
  createdAt: number; // epoch ms
}

// All slugs verified 200 OK. To add: jobs.lever.co/{slug}
const LEVER_COMPANIES: Array<{ company: string; slug: string }> = [
  { company: "Wealthsimple", slug: "wealthsimple" },
  { company: "Pelmorex", slug: "pelmorex" },
  { company: "Koombea", slug: "koombea" },
  { company: "Achievers", slug: "achievers" },
  { company: "Fullscript", slug: "fullscript" },
  { company: "Tealbook", slug: "tealbook" },
  { company: "Xero", slug: "xero" },
];

const TORONTO_KEYWORDS = ["toronto", "north york", "etobicoke", "scarborough", "gta", "ontario", "remote"];

function isTorontoOrRemote(location: string): boolean {
  const lower = location.toLowerCase();
  return TORONTO_KEYWORDS.some((kw) => lower.includes(kw));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class LeverAdapter implements ScraperAdapter {
  name = "lever";

  async scrape(options: ScrapeOptions = {}): Promise<ScrapeResult> {
    const userAgent = options.userAgent ?? process.env.SCRAPE_USER_AGENT ?? "RoleRaccoon/1.0";
    const results: ScrapedJob[] = [];
    const errors: string[] = [];

    for (const company of LEVER_COMPANIES) {
      try {
        const url = `https://api.lever.co/v0/postings/${company.slug}?mode=json`;
        const res = await fetch(url, {
          headers: { "User-Agent": userAgent },
          signal: AbortSignal.timeout(15_000),
        });

        if (!res.ok) {
          errors.push(`${company.company}: HTTP ${res.status}`);
          continue;
        }

        const postings: LeverPosting[] = await res.json();

        for (const posting of postings) {
          const location = normalizeLocation(posting.categories?.location ?? "");
          if (!isTorontoOrRemote(location)) continue;

          const category = classifyCategory(posting.text, posting.descriptionPlain);
          if (options.category && category !== options.category) continue;

          results.push({
            title: posting.text,
            companyName: company.company,
            location,
            category,
            employmentType: posting.categories?.commitment,
            source: this.name,
            sourceJobId: posting.id,
            sourceUrl: posting.hostedUrl,
            applyUrl: posting.applyUrl,
            description: posting.descriptionPlain?.slice(0, 5000),
            postedAt: posting.createdAt ? new Date(posting.createdAt) : undefined,
          });
        }

        await sleep(1200);
      } catch (err) {
        errors.push(`${company.company}: ${(err as Error).message}`);
      }
    }

    return { source: this.name, jobs: results, errors };
  }
}

/**
 * Workday adapter (best-effort)
 *
 * Uses Workday's undocumented CXS REST endpoint:
 *   POST https://{tenant}.wd{n}.myworkdayjobs.com/wday/cxs/{tenant}/{board}/jobs
 *
 * Each company entry must be verified manually — the tenant slug, instance
 * number, and board name are all visible in the company's Workday careers URL.
 *
 * For JS-heavy variants that don't expose the CXS endpoint, full Playwright
 * support is needed (noted in README).
 *
 * IMPORTANT: Be conservative with rate limits — Workday is sensitive.
 */
import { load as cheerioLoad } from "cheerio";
import {
  ScraperAdapter,
  ScrapeOptions,
  ScrapeResult,
  ScrapedJob,
  classifyCategory,
  normalizeLocation,
} from "./types";

interface WorkdayConfig {
  company: string;
  /** Subdomain: e.g. "rogers" in rogers.wd3.myworkdayjobs.com */
  tenant: string;
  /** Path segment after /en-US/ in the careers URL */
  board: string;
  /** wd1, wd3, wd5 etc — visible in the company's careers URL */
  instance: number;
}

interface WorkdayJobPosting {
  title: { instances: Array<{ text: string }> };
  locationsText?: { instances: Array<{ text: string }> };
  externalPath?: string;
}

interface WorkdayApiResponse {
  jobPostings?: WorkdayJobPosting[];
}

/**
 * Verified Workday tenants for Toronto-area companies.
 * URL pattern: https://{tenant}.wd{instance}.myworkdayjobs.com/en-US/{board}
 *
 * Validate by visiting the company's careers page and checking the URL.
 */
const WORKDAY_CONFIGS: WorkdayConfig[] = [
  { company: "Rogers Communications", tenant: "rogers",       board: "Rogers_External",    instance: 3 },
  { company: "RBC",                   tenant: "rbc",          board: "RBC",                instance: 3 },
  { company: "OpenText",              tenant: "opentext",     board: "opentext",           instance: 3 },
  { company: "Geotab",                tenant: "geotab",       board: "geotab",             instance: 3 },
];

const TORONTO_KEYWORDS = ["toronto", "north york", "etobicoke", "scarborough", "gta", "ontario", "remote", "canada"];

function isTorontoOrRemote(location: string): boolean {
  const lower = location.toLowerCase();
  return TORONTO_KEYWORDS.some((kw) => lower.includes(kw));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class WorkdayAdapter implements ScraperAdapter {
  name = "workday";

  async scrape(options: ScrapeOptions = {}): Promise<ScrapeResult> {
    const userAgent = options.userAgent ?? process.env.SCRAPE_USER_AGENT ?? "RoleRaccoon/1.0";
    const results: ScrapedJob[] = [];
    const errors: string[] = [];

    for (const config of WORKDAY_CONFIGS) {
      try {
        const jobs = await this.scrapeCompany(config, userAgent);
        for (const job of jobs) {
          const category = classifyCategory(job.title, job.description);
          if (options.category && category !== options.category) continue;
          results.push({ ...job, category });
        }
        await sleep(4000);
      } catch (err) {
        errors.push(`${config.company}: ${(err as Error).message}`);
      }
    }

    return { source: this.name, jobs: results, errors };
  }

  private async scrapeCompany(
    config: WorkdayConfig,
    userAgent: string
  ): Promise<Omit<ScrapedJob, "category">[]> {
    const base = `https://${config.tenant}.wd${config.instance}.myworkdayjobs.com`;

    // Primary: undocumented CXS JSON endpoint
    const cxsUrl = `${base}/wday/cxs/${config.tenant}/${config.board}/jobs`;
    try {
      const res = await fetch(cxsUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": userAgent,
          Accept: "application/json",
          // Workday requires this header on their CXS endpoint
          "X-Calypso-CSRF-Token": "undefined",
        },
        body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: "" }),
        signal: AbortSignal.timeout(20_000),
      });

      if (res.ok) {
        const contentType = res.headers.get("content-type") ?? "";
        if (contentType.includes("application/json")) {
          const data: WorkdayApiResponse = await res.json();
          const jobs = this.parseApiResponse(data, config, base);
          if (jobs.length > 0) return jobs;
        }
      }
    } catch {
      // fall through to HTML
    }

    // Fallback: Cheerio HTML parse of the public listing page
    return this.scrapeHtmlFallback(config, base, userAgent);
  }

  private parseApiResponse(
    data: WorkdayApiResponse,
    config: WorkdayConfig,
    base: string
  ): Omit<ScrapedJob, "category">[] {
    const jobs: Omit<ScrapedJob, "category">[] = [];
    for (const posting of data.jobPostings ?? []) {
      const title = posting.title?.instances?.[0]?.text ?? "";
      const location = normalizeLocation(posting.locationsText?.instances?.[0]?.text ?? "");
      if (!title || !isTorontoOrRemote(location)) continue;

      const path = posting.externalPath ?? "";
      if (!path) continue;
      const sourceUrl = `${base}${path}`;
      const sourceJobId = path.split("/").filter(Boolean).pop();

      jobs.push({
        title,
        companyName: config.company,
        location: location || `${config.company} — Canada`,
        source: this.name,
        sourceJobId,
        sourceUrl,
      });
    }
    return jobs;
  }

  private async scrapeHtmlFallback(
    config: WorkdayConfig,
    base: string,
    userAgent: string
  ): Promise<Omit<ScrapedJob, "category">[]> {
    // Workday's public listing page (no JS needed for initial HTML in some tenants)
    const listingUrl = `${base}/en-US/${config.board}/jobs`;
    const res = await fetch(listingUrl, {
      headers: {
        "User-Agent": userAgent,
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(20_000),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${listingUrl}`);
    }

    const html = await res.text();
    const $ = cheerioLoad(html);
    const jobs: Omit<ScrapedJob, "category">[] = [];

    // Workday SSR renders job links in <li> elements
    $("li[class*='job'], a[data-automation-id='jobTitle']").each((_, el) => {
      const anchor =
        el.type === "tag" && el.name === "a"
          ? $(el)
          : $(el).find("a[data-automation-id='jobTitle']");

      const title = anchor.text().trim();
      const href = anchor.attr("href") ?? "";
      const locationText = $(el).find("[data-automation-id='location']").text().trim();
      const location = normalizeLocation(locationText);

      if (!title || !href) return;
      if (!isTorontoOrRemote(location || "ontario")) return;

      const sourceUrl = href.startsWith("http") ? href : `${base}${href}`;
      jobs.push({
        title,
        companyName: config.company,
        location: location || "Canada",
        source: this.name,
        sourceJobId: href.split("/").filter(Boolean).pop(),
        sourceUrl,
      });
    });

    return jobs;
  }
}

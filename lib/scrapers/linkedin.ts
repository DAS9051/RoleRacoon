/**
 * LinkedIn adapter — uses LinkedIn's public guest job search API.
 *
 * Endpoint: https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search
 * This is the same endpoint LinkedIn's own job search page uses for infinite scroll.
 * No authentication required — it returns HTML fragments parseable with Cheerio.
 *
 * Search queries are Toronto-scoped using LinkedIn's geoId for Toronto (101174742)
 * and Ontario (102181781).
 *
 * Rate limits: LinkedIn aggressively rate-limits. Keep delays >= 3s between pages,
 * rotate user agents if needed, and never run more frequently than every 30 min.
 *
 * ToS note: LinkedIn's ToS prohibits scraping. This adapter is provided for
 * educational/personal use only. Consider LinkedIn's official Jobs API for
 * production use (requires partner approval).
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

const LINKEDIN_BASE = "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search";

// Toronto geoId on LinkedIn
const TORONTO_GEO_ID = "101174742";

// Search queries to cover SWE, Data, and Research roles in Toronto
const SEARCH_QUERIES = [
  "software engineer",
  "data engineer",
  "data scientist",
  "machine learning engineer",
  "research scientist",
  "backend engineer",
  "frontend engineer",
  "full stack engineer",
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parsePostedAt(text: string): Date | undefined {
  const lower = text.toLowerCase().trim();
  const now = Date.now();
  const match = lower.match(/(\d+)\s+(minute|hour|day|week|month)/);
  if (!match) return undefined;
  const n = parseInt(match[1], 10);
  const unit = match[2];
  const unitMs: Record<string, number> = {
    minute: 60_000,
    hour: 3_600_000,
    day: 86_400_000,
    week: 604_800_000,
    month: 2_592_000_000,
  };
  return new Date(now - n * (unitMs[unit] ?? 86_400_000));
}

export class LinkedInAdapter implements ScraperAdapter {
  name = "linkedin";

  async scrape(options: ScrapeOptions = {}): Promise<ScrapeResult> {
    const userAgent =
      options.userAgent ??
      process.env.SCRAPE_USER_AGENT ??
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

    const results: ScrapedJob[] = [];
    const errors: string[] = [];
    const seenIds = new Set<string>();

    const queries =
      options.category === "research"
        ? ["research scientist", "ml researcher", "research engineer"]
        : options.category === "data"
        ? ["data engineer", "data scientist", "machine learning engineer", "analytics engineer"]
        : SEARCH_QUERIES;

    for (const query of queries) {
      try {
        // Fetch up to 2 pages (25 jobs each) per query
        for (let start = 0; start < 50; start += 25) {
          const url = new URL(LINKEDIN_BASE);
          url.searchParams.set("keywords", query);
          url.searchParams.set("location", "Toronto, Ontario, Canada");
          url.searchParams.set("geoId", TORONTO_GEO_ID);
          url.searchParams.set("f_TPR", "r604800"); // posted in last 7 days
          url.searchParams.set("position", "1");
          url.searchParams.set("pageNum", String(Math.floor(start / 25)));
          url.searchParams.set("start", String(start));

          const res = await fetch(url.toString(), {
            headers: {
              "User-Agent": userAgent,
              Accept: "text/html,application/xhtml+xml,*/*",
              "Accept-Language": "en-CA,en;q=0.9",
              Referer: "https://www.linkedin.com/jobs/search/",
            },
            signal: AbortSignal.timeout(15_000),
          });

          if (!res.ok) {
            if (res.status === 429) {
              errors.push(`LinkedIn rate limited (429) on query "${query}" — slow down`);
              await sleep(10_000);
              break;
            }
            errors.push(`LinkedIn query "${query}" start=${start}: HTTP ${res.status}`);
            break;
          }

          const html = await res.text();
          if (!html.trim()) break; // no more results

          const jobs = this.parseJobCards(html, userAgent);
          let addedThisPage = 0;
          for (const job of jobs) {
            if (!job.sourceJobId || seenIds.has(job.sourceJobId)) continue;
            seenIds.add(job.sourceJobId);

            const category = classifyCategory(job.title, job.description);
            if (options.category && category !== options.category) continue;

            results.push({ ...job, category });
            addedThisPage++;
          }

          if (addedThisPage === 0) break; // no new unique results
          await sleep(3000);
        }

        await sleep(2000);
      } catch (err) {
        errors.push(`LinkedIn query "${query}": ${(err as Error).message}`);
      }
    }

    return { source: this.name, jobs: results, errors };
  }

  private parseJobCards(html: string, _userAgent: string): Omit<ScrapedJob, "category">[] {
    const $ = cheerioLoad(html);
    const jobs: Omit<ScrapedJob, "category">[] = [];

    $("li").each((_, el) => {
      const card = $(el);

      // Job ID — prefer data-entity-urn, fallback to URL
      const urn = card.find("[data-entity-urn]").first().attr("data-entity-urn") ?? "";
      const urnMatch = urn.match(/jobPosting:(\d+)/);
      const urlMatch = card
        .find("a[href*='/jobs/view/']")
        .first()
        .attr("href")
        ?.match(/[^/]+-(\d+)(?:\?|$)/);
      const sourceJobId = urnMatch?.[1] ?? urlMatch?.[1];
      if (!sourceJobId) return;

      const sourceUrl = `https://www.linkedin.com/jobs/view/${sourceJobId}/`;

      // Title
      const title = card.find(".base-search-card__title, h3.base-search-card__title")
        .first().text().trim();
      if (!title) return;

      // Company — strip nested links
      const company = card
        .find(".base-search-card__subtitle, h4.base-search-card__subtitle")
        .first()
        .text()
        .trim();

      // Location
      const rawLocation = card.find(".job-search-card__location").first().text().trim();
      const location = normalizeLocation(rawLocation) || "Toronto, ON";

      // Posted date
      const timeEl = card.find("time").first();
      const dateAttr = timeEl.attr("datetime");
      const dateText = timeEl.text().trim();
      const postedAt = dateAttr ? new Date(dateAttr) : parsePostedAt(dateText);

      if (!company) return;

      jobs.push({
        title,
        companyName: company,
        location,
        source: "linkedin",
        sourceJobId,
        sourceUrl,
        applyUrl: sourceUrl,
        postedAt,
      });
    });

    return jobs;
  }
}

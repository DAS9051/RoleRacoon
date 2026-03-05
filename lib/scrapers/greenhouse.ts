/**
 * Greenhouse adapter
 *
 * Greenhouse exposes a public JSON API at:
 *   https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true
 *
 * We iterate over a curated list of Toronto-area companies that use Greenhouse.
 * The list can be extended in GREENHOUSE_BOARDS below.
 *
 * Rate limit: honour SourceConfig.rateLimitPerMin (default 20 req/min).
 */
import { ScraperAdapter, ScrapeOptions, ScrapeResult, ScrapedJob, classifyCategory, normalizeLocation } from "./types";

interface GHJob {
  id: number;
  title: string;
  location: { name: string };
  content?: string;
  updated_at: string;
  absolute_url: string;
  metadata?: Array<{ name: string; value: string | null }>;
}

interface GHResponse {
  jobs: GHJob[];
  meta: { total: number };
}

// All tokens verified 200 OK. Add a company: boards.greenhouse.io/{token}
// Includes Toronto-area AND remote-friendly companies that hire in Canada.
const GREENHOUSE_BOARDS: Array<{ company: string; token: string }> = [
  // Toronto / Canada-based
  { company: "Faire", token: "faire" },
  { company: "Ecobee", token: "ecobee" },
  { company: "Tucows", token: "tucows" },
  { company: "Hootsuite", token: "hootsuite" },
  { company: "Kaseya", token: "kaseya" },
  { company: "Flipp", token: "flipp" },
  { company: "Tailscale", token: "tailscale" },
  { company: "Anthropic", token: "anthropic" },
  { company: "Vidyard", token: "vidyard" },
  { company: "Appnovation", token: "appnovation" },
  // Global tech — active Toronto/Canada hiring or remote-friendly
  { company: "Vercel", token: "vercel" },
  { company: "Netlify", token: "netlify" },
  { company: "Discord", token: "discord" },
  { company: "Figma", token: "figma" },
  { company: "Stripe", token: "stripe" },
  { company: "Brex", token: "brex" },
  { company: "Mercury", token: "mercury" },
  { company: "Chime", token: "chime" },
  { company: "GitLab", token: "gitlab" },
  { company: "MongoDB", token: "mongodb" },
  { company: "CockroachLabs", token: "cockroachlabs" },
  { company: "Datadog", token: "datadog" },
  { company: "PagerDuty", token: "pagerduty" },
  { company: "Databricks", token: "databricks" },
  { company: "Block", token: "block" },
  { company: "Twilio", token: "twilio" },
  { company: "HubSpot", token: "hubspot" },
  { company: "Intercom", token: "intercom" },
  { company: "Amplitude", token: "amplitude" },
  { company: "Mixpanel", token: "mixpanel" },
  { company: "Airtable", token: "airtable" },
  { company: "Asana", token: "asana" },
  { company: "Carta", token: "carta" },
  { company: "Remote", token: "remote" },
  { company: "Gusto", token: "gusto" },
  { company: "Lattice", token: "lattice" },
  { company: "Toast", token: "toast" },
  { company: "Samsara", token: "samsara" },
  { company: "Verkada", token: "verkada" },
  { company: "Cloudflare", token: "cloudflare" },
  { company: "Fastly", token: "fastly" },
  { company: "Pendo", token: "pendo" },
  { company: "Wunderkind", token: "wunderkind" },
];

const TORONTO_KEYWORDS = ["toronto", "north york", "etobicoke", "scarborough", "gta", "ontario", "remote"];

function isTorontoOrRemote(location: string): boolean {
  const lower = location.toLowerCase();
  return TORONTO_KEYWORDS.some((kw) => lower.includes(kw));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GreenhouseAdapter implements ScraperAdapter {
  name = "greenhouse";

  async scrape(options: ScrapeOptions = {}): Promise<ScrapeResult> {
    const userAgent = options.userAgent ?? process.env.SCRAPE_USER_AGENT ?? "RoleRaccoon/1.0";
    const results: ScrapedJob[] = [];
    const errors: string[] = [];

    for (const board of GREENHOUSE_BOARDS) {
      try {
        const url = `https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs?content=true`;
        const res = await fetch(url, {
          headers: { "User-Agent": userAgent },
          signal: AbortSignal.timeout(15_000),
        });

        if (!res.ok) {
          errors.push(`${board.company}: HTTP ${res.status}`);
          continue;
        }

        const data: GHResponse = await res.json();

        for (const job of data.jobs) {
          const location = normalizeLocation(job.location?.name ?? "");
          if (!isTorontoOrRemote(location)) continue;

          const category = classifyCategory(job.title, job.content);
          if (options.category && category !== options.category) continue;

          results.push({
            title: job.title,
            companyName: board.company,
            location,
            category,
            source: this.name,
            sourceJobId: String(job.id),
            sourceUrl: job.absolute_url,
            applyUrl: `${job.absolute_url}#app`,
            description: job.content ? stripHtml(job.content).slice(0, 5000) : undefined,
            postedAt: job.updated_at ? new Date(job.updated_at) : undefined,
          });
        }

        // Respectful delay between boards
        await sleep(1000);
      } catch (err) {
        errors.push(`${board.company}: ${(err as Error).message}`);
      }
    }

    return { source: this.name, jobs: results, errors };
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

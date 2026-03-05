import { ScraperAdapter, ScrapeOptions, ScrapeResult } from "./types";
import { GreenhouseAdapter } from "./greenhouse";
import { LeverAdapter } from "./lever";
import { WorkdayAdapter } from "./workday";
import { LinkedInAdapter } from "./linkedin";
import { IndeedAdapter } from "./indeed";

const registry: ScraperAdapter[] = [
  new GreenhouseAdapter(),
  new LeverAdapter(),
  new WorkdayAdapter(),
  new LinkedInAdapter(),
  new IndeedAdapter(),
];

export function getAdapter(source: string): ScraperAdapter | undefined {
  return registry.find((a) => a.name === source);
}

export function getAllAdapters(): ScraperAdapter[] {
  return registry;
}

export { GreenhouseAdapter, LeverAdapter, WorkdayAdapter, LinkedInAdapter, IndeedAdapter };
export type { ScraperAdapter, ScrapeOptions, ScrapeResult };

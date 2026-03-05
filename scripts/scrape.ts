#!/usr/bin/env ts-node
/**
 * CLI scrape runner — used by `npm run scrape:run`
 * Can also be wired up as a cron job when Redis/BullMQ is unavailable.
 *
 * Usage:
 *   npm run scrape:run                      # run all enabled sources
 *   npm run scrape:run -- --source lever    # run a single source
 */
import { config } from "dotenv";
config({ path: ".env" });

import { runAllEnabledScrapes, runScrapeForSource } from "../lib/scrapeRunner";

async function main() {
  const args = process.argv.slice(2);
  const sourceIndex = args.indexOf("--source");
  const source = sourceIndex !== -1 ? args[sourceIndex + 1] : undefined;

  console.log(`[scrape] Starting ${source ? `source: ${source}` : "all enabled sources"}`);
  const start = Date.now();

  const summaries = source
    ? [await runScrapeForSource(source)]
    : await runAllEnabledScrapes();

  for (const s of summaries) {
    const icon = s.status === "success" ? "✓" : s.status === "partial" ? "~" : "✗";
    console.log(
      `  ${icon} ${s.source}: fetched=${s.jobsFetched} inserted=${s.jobsInserted} updated=${s.jobsUpdated} (${s.durationMs}ms)`
    );
    if (s.errors.length > 0) {
      s.errors.forEach((e) => console.warn(`      ↳ error: ${e}`));
    }
  }

  console.log(`[scrape] Done in ${Date.now() - start}ms`);
  process.exit(0);
}

main().catch((err) => {
  console.error("[scrape] Fatal:", err);
  process.exit(1);
});

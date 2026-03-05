#!/usr/bin/env ts-node
/**
 * CLI verification runner — used by `npm run verify:run`
 *
 * Usage:
 *   npm run verify:run                           # verify up to 50 stale jobs
 *   npm run verify:run -- --limit 100            # higher batch size
 *   npm run verify:run -- --older-than-hours 12  # only jobs not checked in 12h
 */
import { config } from "dotenv";
config({ path: ".env" });

import { verifyBatch } from "../lib/verification/verifyJob";

async function main() {
  const args = process.argv.slice(2);

  const limitIdx = args.indexOf("--limit");
  const limit = limitIdx !== -1 ? parseInt(args[limitIdx + 1], 10) : 50;

  const hoursIdx = args.indexOf("--older-than-hours");
  const olderThanHours = hoursIdx !== -1 ? parseInt(args[hoursIdx + 1], 10) : 6;

  console.log(`[verify] Starting batch: limit=${limit} olderThanHours=${olderThanHours}`);
  const start = Date.now();

  const result = await verifyBatch({ limit, olderThanHours });

  console.log(
    `[verify] Done: verified=${result.verified} errors=${result.errors} in ${Date.now() - start}ms`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("[verify] Fatal:", err);
  process.exit(1);
});

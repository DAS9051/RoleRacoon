/**
 * Core scrape runner — shared between:
 *  - POST /api/admin/scrape
 *  - scripts/scrape.ts
 *  - BullMQ worker (if Redis available)
 */
import { prisma } from "./prisma";
import { getAllAdapters } from "./scrapers";
import type { ScrapedJob } from "./scrapers/types";

export interface ScrapeRunSummary {
  source: string;
  status: "success" | "partial" | "failed";
  jobsFetched: number;
  jobsInserted: number;
  jobsUpdated: number;
  errors: string[];
  durationMs: number;
}

export async function runScrapeForSource(source: string): Promise<ScrapeRunSummary> {
  const startedAt = new Date();
  const adapter = getAllAdapters().find((a) => a.name === source);

  if (!adapter) {
    return {
      source,
      status: "failed",
      jobsFetched: 0,
      jobsInserted: 0,
      jobsUpdated: 0,
      errors: [`No adapter found for source: ${source}`],
      durationMs: 0,
    };
  }

  // Check SourceConfig enabled flag
  const config = await prisma.sourceConfig.findUnique({ where: { source } });
  if (config && !config.enabled) {
    return {
      source,
      status: "failed",
      jobsFetched: 0,
      jobsInserted: 0,
      jobsUpdated: 0,
      errors: [`Source ${source} is disabled in SourceConfig`],
      durationMs: 0,
    };
  }

  let result;
  try {
    result = await adapter.scrape();
  } catch (err) {
    const finishedAt = new Date();
    await prisma.scrapeRun.create({
      data: {
        source,
        startedAt,
        finishedAt,
        status: "failed",
        errors: [(err as Error).message],
      },
    });
    return {
      source,
      status: "failed",
      jobsFetched: 0,
      jobsInserted: 0,
      jobsUpdated: 0,
      errors: [(err as Error).message],
      durationMs: finishedAt.getTime() - startedAt.getTime(),
    };
  }

  const { inserted, updated } = await upsertJobs(result.jobs);

  const finishedAt = new Date();
  const status = result.errors.length === 0 ? "success" : "partial";

  await prisma.scrapeRun.create({
    data: {
      source,
      startedAt,
      finishedAt,
      status,
      jobsFetched: result.jobs.length,
      jobsInserted: inserted,
      jobsUpdated: updated,
      errors: result.errors,
    },
  });

  return {
    source,
    status,
    jobsFetched: result.jobs.length,
    jobsInserted: inserted,
    jobsUpdated: updated,
    errors: result.errors,
    durationMs: finishedAt.getTime() - startedAt.getTime(),
  };
}

export async function runAllEnabledScrapes(): Promise<ScrapeRunSummary[]> {
  const configs = await prisma.sourceConfig.findMany({ where: { enabled: true } });
  const enabledSources = configs.map((c) => c.source);

  const summaries: ScrapeRunSummary[] = [];
  for (const source of enabledSources) {
    const summary = await runScrapeForSource(source);
    summaries.push(summary);
  }
  return summaries;
}

async function upsertJobs(jobs: ScrapedJob[]): Promise<{ inserted: number; updated: number }> {
  let inserted = 0;
  let updated = 0;
  const now = new Date();

  for (const job of jobs) {
    const existing = await prisma.job.findUnique({ where: { sourceUrl: job.sourceUrl } });

    if (existing) {
      await prisma.job.update({
        where: { id: existing.id },
        data: {
          title: job.title,
          companyName: job.companyName,
          location: job.location,
          description: job.description ?? existing.description,
          postedAt: job.postedAt ?? existing.postedAt,
          applicationDeadline: job.applicationDeadline ?? existing.applicationDeadline,
          lastSeenAt: now,
        },
      });
      updated++;
    } else {
      await prisma.job.create({
        data: {
          title: job.title,
          companyName: job.companyName,
          location: job.location,
          category: job.category,
          employmentType: job.employmentType,
          source: job.source,
          sourceJobId: job.sourceJobId,
          sourceUrl: job.sourceUrl,
          applyUrl: job.applyUrl,
          description: job.description,
          postedAt: job.postedAt,
          applicationDeadline: job.applicationDeadline,
          firstSeenAt: now,
          lastSeenAt: now,
          status: "active",
          confidenceScore: 50,
        },
      });
      inserted++;
    }
  }

  return { inserted, updated };
}

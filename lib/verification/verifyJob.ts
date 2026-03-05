/**
 * Job verification engine
 *
 * Runs a series of checks against a job listing and produces:
 *  - A confidence score (0–100)
 *  - A status: active | likely_closed | closed
 *  - Explainable per-check results logged to VerificationLog
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import type { Job, CheckType, CheckResult } from "@prisma/client";

// ─── Closed-phrase detection ─────────────────────────────────────────────────

const CLOSED_PHRASES = [
  /no longer accepting/i,
  /position (has been )?filled/i,
  /this job (is|has been) closed/i,
  /this posting (is|has been) closed/i,
  /this position (is|has been) (filled|closed)/i,
  /applications? (are )?closed/i,
  /job not found/i,
  /page not found/i,
  /404/,
  /this job listing is no longer active/i,
  /vacancy (has been )?filled/i,
  /posting removed/i,
  /expired/i,
  /this role has been closed/i,
];

function detectClosedPhrases(text: string): { detected: boolean; phrase: string | null } {
  for (const re of CLOSED_PHRASES) {
    if (re.test(text)) {
      return { detected: true, phrase: re.source };
    }
  }
  return { detected: false, phrase: null };
}

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

interface FetchResult {
  ok: boolean;
  status: number;
  body: string;
  redirected: boolean;
  finalUrl: string;
}

async function safeFetch(url: string, method: "HEAD" | "GET" = "HEAD"): Promise<FetchResult | null> {
  try {
    const res = await fetch(url, {
      method,
      headers: {
        "User-Agent": process.env.SCRAPE_USER_AGENT ?? "RoleRaccoon/1.0",
        Accept: "text/html,application/xhtml+xml,*/*",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(12_000),
    });

    let body = "";
    if (method === "GET") {
      // Read up to 64 KB to detect closed phrases
      const reader = res.body?.getReader();
      if (reader) {
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        while (totalBytes < 65_536) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          totalBytes += value.length;
        }
        reader.cancel();
        body = new TextDecoder().decode(Buffer.concat(chunks));
      }
    }

    return {
      ok: res.ok,
      status: res.status,
      body,
      redirected: res.redirected,
      finalUrl: res.url,
    };
  } catch {
    return null;
  }
}

// ─── Apply-signal detection ───────────────────────────────────────────────────

const APPLY_SIGNALS = [
  /apply now/i,
  /apply for this job/i,
  /submit (your )?application/i,
  /apply (to|for) this (position|role)/i,
  /<button[^>]*apply/i,
  /id="apply"/i,
  /data-automation-id="applyButton"/i,
];

function detectApplySignal(html: string): boolean {
  return APPLY_SIGNALS.some((re) => re.test(html));
}

// ─── Scoring logic ────────────────────────────────────────────────────────────

interface ScoreEvent {
  delta: number;
  reason: string;
}

function computeScore(events: ScoreEvent[]): number {
  const raw = events.reduce((acc, e) => acc + e.delta, 50);
  return Math.min(100, Math.max(0, raw));
}

function scoreToStatus(score: number, hardFail: boolean): "active" | "likely_closed" | "closed" {
  if (hardFail || score < 35) return "closed";
  if (score < 65) return "likely_closed";
  return "active";
}

// ─── Main verification function ───────────────────────────────────────────────

export interface VerifyJobResult {
  jobId: string;
  confidenceScore: number;
  status: "active" | "likely_closed" | "closed";
  checks: Array<{
    checkType: CheckType;
    result: CheckResult;
    details: Prisma.InputJsonValue;
  }>;
}

export async function verifyJob(job: Job): Promise<VerifyJobResult> {
  const scoreEvents: ScoreEvent[] = [];
  let hardFail = false;

  const checks: VerifyJobResult["checks"] = [];

  const log = (
    checkType: CheckType,
    result: CheckResult,
    details: Prisma.InputJsonValue,
    delta: number
  ) => {
    checks.push({ checkType, result, details });
    scoreEvents.push({ delta, reason: checkType });
  };

  // ── 1. Recency bonus: +30 if seen < 3 days ago ───────────────────────────
  const daysSinceLastSeen =
    (Date.now() - job.lastSeenAt.getTime()) / (1000 * 60 * 60 * 24);
  if (daysSinceLastSeen < 3) {
    log("url_alive", "pass", { daysSinceLastSeen, reason: "recently_seen" }, 30);
  }

  // ── 2. Staleness penalty: -30 if no refresh in >21 days ─────────────────
  if (daysSinceLastSeen > 21) {
    log("url_alive", "fail", { daysSinceLastSeen, reason: "stale" }, -30);
  }

  // ── 3. Deadline check ────────────────────────────────────────────────────
  if (job.applicationDeadline) {
    const isPast = job.applicationDeadline < new Date();
    if (isPast) {
      hardFail = true;
      log("deadline_parse", "fail", { deadline: job.applicationDeadline, reason: "past_deadline" }, -50);
    } else {
      log("deadline_parse", "pass", { deadline: job.applicationDeadline }, 15);
    }
  }

  // ── 4. Source URL liveness ───────────────────────────────────────────────
  if (job.sourceUrl) {
    const headResult = await safeFetch(job.sourceUrl, "HEAD");

    if (!headResult || !headResult.ok) {
      // Try GET as fallback
      const getResult = await safeFetch(job.sourceUrl, "GET");
      if (!getResult || !getResult.ok) {
        hardFail = true;
        log("url_alive", "fail", { url: job.sourceUrl, status: headResult?.status ?? 0 }, -40);
      } else {
        // GET succeeded — check for closed phrases
        const { detected, phrase } = detectClosedPhrases(getResult.body);
        if (detected) {
          hardFail = true;
          log("content_closed_phrase", "fail", { phrase }, -40);
        } else {
          log("url_alive", "pass", { url: job.sourceUrl, via: "get_fallback" }, 25);
          const hasApply = detectApplySignal(getResult.body);
          if (hasApply) {
            log("apply_signal", "pass", {}, 20);
          } else {
            log("apply_signal", "uncertain", { reason: "no_apply_signal_in_html" }, 0);
          }
        }
      }
    } else {
      log("url_alive", "pass", { url: job.sourceUrl, status: headResult.status }, 25);

      // Full GET to check closed phrases and apply signal
      const getResult = await safeFetch(job.sourceUrl, "GET");
      if (getResult?.ok) {
        const { detected, phrase } = detectClosedPhrases(getResult.body);
        if (detected) {
          hardFail = true;
          log("content_closed_phrase", "fail", { phrase }, -40);
        } else {
          log("content_closed_phrase", "pass", { reason: "no_closed_phrases" }, 0);
          const hasApply = detectApplySignal(getResult.body);
          if (hasApply) {
            log("apply_signal", "pass", {}, 20);
          } else {
            log("apply_signal", "uncertain", { reason: "no_apply_signal_in_html" }, 0);
          }
        }
      }
    }
  }

  // ── 5. Apply URL liveness (separate from sourceUrl) ──────────────────────
  if (job.applyUrl && job.applyUrl !== job.sourceUrl) {
    const applyResult = await safeFetch(job.applyUrl, "HEAD");
    if (applyResult?.ok) {
      log("apply_signal", "pass", { applyUrl: job.applyUrl }, 5);
    } else {
      log("apply_signal", "fail", { applyUrl: job.applyUrl, status: applyResult?.status ?? 0 }, -10);
    }
  }

  const confidenceScore = computeScore(scoreEvents);
  const status = scoreToStatus(confidenceScore, hardFail);

  // Persist verification logs
  await prisma.$transaction([
    prisma.verificationLog.createMany({
      data: checks.map((c) => ({
        jobId: job.id,
        checkType: c.checkType,
        result: c.result,
        details: c.details,
      })),
    }),
    prisma.job.update({
      where: { id: job.id },
      data: {
        confidenceScore,
        status,
        lastVerifiedAt: new Date(),
      },
    }),
  ]);

  return { jobId: job.id, confidenceScore, status, checks };
}

// ─── Batch verifier ───────────────────────────────────────────────────────────

export async function verifyBatch(opts: {
  limit?: number;
  olderThanHours?: number;
}): Promise<{ verified: number; errors: number }> {
  const cutoff = new Date(
    Date.now() - (opts.olderThanHours ?? 6) * 60 * 60 * 1000
  );

  const jobs = await prisma.job.findMany({
    where: {
      status: { not: "closed" },
      OR: [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: cutoff } }],
    },
    orderBy: { lastVerifiedAt: "asc" },
    take: opts.limit ?? 50,
  });

  let verified = 0;
  let errors = 0;

  for (const job of jobs) {
    try {
      await verifyJob(job);
      verified++;
      // Polite delay between requests
      await new Promise((r) => setTimeout(r, 500));
    } catch (err) {
      console.error(`[verify] ${job.id}: ${(err as Error).message}`);
      errors++;
    }
  }

  return { verified, errors };
}

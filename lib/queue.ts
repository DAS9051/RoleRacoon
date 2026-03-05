/**
 * Queue abstraction: uses BullMQ when Redis is available, otherwise falls back
 * to an in-process async execution that can be triggered from cron/scripts.
 */
import { getRedis, isRedisAvailable } from "./redis";

export type JobQueueName = "scrape" | "verify";

// Lazy-loaded to avoid importing bullmq on Redis-less deployments
async function getBullQueue(name: JobQueueName) {
  const { Queue } = await import("bullmq");
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) throw new Error("Redis not available");
  // Pass the URL string directly so BullMQ uses its own bundled ioredis
  return new Queue(name, { connection: { url: redisUrl, maxRetriesPerRequest: null } });
}

export async function enqueueJob(
  queue: JobQueueName,
  data: Record<string, unknown>,
  opts: { delay?: number } = {}
) {
  if (!isRedisAvailable()) {
    // Fallback: log and return a no-op token. Scripts handle execution directly.
    console.warn(`[Queue] Redis unavailable — ${queue} job not enqueued. Run scripts manually.`);
    return { id: "noop" };
  }

  const q = await getBullQueue(queue);
  return q.add(queue, data, {
    delay: opts.delay,
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
  });
}

export async function getQueueStats(queue: JobQueueName) {
  if (!isRedisAvailable()) {
    return { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 };
  }
  const q = await getBullQueue(queue);
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    q.getWaitingCount(),
    q.getActiveCount(),
    q.getCompletedCount(),
    q.getFailedCount(),
    q.getDelayedCount(),
  ]);
  return { waiting, active, completed, failed, delayed };
}

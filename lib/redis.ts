import IORedis from "ioredis";

let redisClient: IORedis | null = null;

export function getRedis(): IORedis | null {
  if (!process.env.REDIS_URL) return null;

  if (!redisClient) {
    redisClient = new IORedis(process.env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });

    redisClient.on("error", (err) => {
      console.error("[Redis] connection error:", err.message);
    });
  }

  return redisClient;
}

export function isRedisAvailable(): boolean {
  return !!process.env.REDIS_URL;
}

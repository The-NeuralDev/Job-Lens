import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redisClient?: Redis | null;
};

export function getRedisClient(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  if (globalForRedis.redisClient !== undefined) {
    return globalForRedis.redisClient;
  }

  try {
    const client = new Redis(url, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 200, 2000);
      },
    });

    client.on("error", (err) => {
      if (process.env.NODE_ENV !== "production") {
        console.warn("Redis warning:", err.message);
      }
    });

    globalForRedis.redisClient = client;
    return client;
  } catch {
    globalForRedis.redisClient = null;
    return null;
  }
}

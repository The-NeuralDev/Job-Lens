import { NextResponse } from "next/server";
import { getRedisClient } from "@/lib/redis";

interface MemoryBucket {
  count: number;
  expiresAt: number;
}

const memoryFallback = new Map<string, MemoryBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetSeconds: number;
}

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const redis = getRedisClient();
  const namespacedKey = `rl:${key}`;

  if (redis) {
    try {
      if (redis.status === "wait") {
        await redis.connect();
      }
      const count = await redis.incr(namespacedKey);
      if (count === 1) {
        await redis.expire(namespacedKey, windowSeconds);
      }
      const ttl = await redis.ttl(namespacedKey);
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        resetSeconds: ttl > 0 ? ttl : windowSeconds,
      };
    } catch {
      // Fall through to in-memory limiter if Redis is temporarily unavailable
    }
  }

  const now = Date.now();
  const existing = memoryFallback.get(namespacedKey);
  if (!existing || existing.expiresAt <= now) {
    memoryFallback.set(namespacedKey, {
      count: 1,
      expiresAt: now + windowSeconds * 1000,
    });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetSeconds: windowSeconds,
    };
  }

  existing.count += 1;
  const resetSeconds = Math.max(
    1,
    Math.ceil((existing.expiresAt - now) / 1000)
  );
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetSeconds,
  };
}

export function rateLimitErrorResponse(resetSeconds: number) {
  return NextResponse.json(
    {
      error: `Too many requests. Please try again in ${resetSeconds} seconds.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(resetSeconds),
      },
    }
  );
}

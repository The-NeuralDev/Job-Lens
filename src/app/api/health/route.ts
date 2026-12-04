import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRedisClient } from "@/lib/redis";

export async function GET() {
  const checks: { db: string; redis: string } = {
    db: "down",
    redis: "not_configured",
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.db = "ok";
  } catch {
    return NextResponse.json(
      { ok: false, checks },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const redis = getRedisClient();
  if (redis) {
    try {
      if (redis.status === "wait") {
        await redis.connect();
      }
      const pong = await redis.ping();
      checks.redis = pong === "PONG" ? "ok" : "degraded";
    } catch {
      checks.redis = "degraded";
    }
  }

  return NextResponse.json(
    { ok: true, checks },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

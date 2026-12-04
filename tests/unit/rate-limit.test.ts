import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  getClientIp,
  rateLimitErrorResponse,
} from "@/lib/rate-limit";

describe("rate-limit", () => {
  it("prioritizes CF-Connecting-IP over X-Forwarded-For and X-Real-IP", () => {
    const req = new Request("https://joblens.neuraldev.in/api/test", {
      headers: {
        "cf-connecting-ip": "203.0.113.5",
        "x-forwarded-for": "198.51.100.1, 10.0.0.1",
        "x-real-ip": "192.0.2.1",
      },
    });
    expect(getClientIp(req)).toBe("203.0.113.5");
  });

  it("falls back to first X-Forwarded-For IP when CF header is absent", () => {
    const req = new Request("https://joblens.neuraldev.in/api/test", {
      headers: {
        "x-forwarded-for": "198.51.100.2, 10.0.0.1",
      },
    });
    expect(getClientIp(req)).toBe("198.51.100.2");
  });

  it("enforces request limits and blocks once threshold is exceeded", async () => {
    const key = `unit-test-${Date.now()}-${Math.random()}`;
    const r1 = await checkRateLimit(key, 2, 60);
    const r2 = await checkRateLimit(key, 2, 60);
    const r3 = await checkRateLimit(key, 2, 60);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(r3.resetSeconds).toBeGreaterThan(0);
  });

  it("builds a 429 response with Retry-After header", async () => {
    const res = rateLimitErrorResponse(42);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
    const body = await res.json();
    expect(body.error).toContain("42 seconds");
  });
});

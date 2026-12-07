import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAuth = vi.fn();
const mockQueryRaw = vi.fn();
const mockResumeFindFirst = vi.fn();
const mockAccountFindUnique = vi.fn();
const mockAnalysisFindFirst = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: (...args: unknown[]) => mockQueryRaw(...args),
    resume: { findFirst: (...args: unknown[]) => mockResumeFindFirst(...args) },
    accountProfile: {
      findUnique: (...args: unknown[]) => mockAccountFindUnique(...args),
    },
    analysis: {
      findFirst: (...args: unknown[]) => mockAnalysisFindFirst(...args),
    },
  },
}));

vi.mock("@/lib/redis", () => ({
  getRedisClient: () => null,
}));

describe("API security & product invariant regression tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/health returns 200 when DB is reachable", async () => {
    mockQueryRaw.mockResolvedValueOnce([{ "?column?": 1 }]);
    const { GET } = await import("@/app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.checks.db).toBe("ok");
  });

  it("GET /api/health returns 503 when DB is unreachable", async () => {
    mockQueryRaw.mockRejectedValueOnce(new Error("DB down"));
    const { GET } = await import("@/app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(503);
    const data = await res.json();
    expect(data.ok).toBe(false);
  });

  it("POST /api/jobs/analyze rejects unauthenticated requests with 401", async () => {
    mockAuth.mockResolvedValueOnce(null);
    const { POST } = await import("@/app/api/jobs/analyze/route");
    const req = new Request("https://joblens.neuraldev.in/api/jobs/analyze", {
      method: "POST",
      body: JSON.stringify({ resumeId: "r1", rawInput: "https://example.com" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("POST /api/jobs/analyze blocks analytics with 403 API_KEY_REQUIRED when user has no saved API key and used all 2 free analyses", async () => {
    mockAuth.mockResolvedValueOnce({ user: { id: "user-no-key" } });
    mockAccountFindUnique.mockResolvedValueOnce({
      encryptedGoogleApiKey: null,
      freeAnalysesUsed: 2,
    });

    const { POST } = await import("@/app/api/jobs/analyze/route");
    const req = new Request("https://joblens.neuraldev.in/api/jobs/analyze", {
      method: "POST",
      body: JSON.stringify({
        resumeId: "res-1",
        rawInput: "https://www.linkedin.com/jobs/view/4477773259/",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.code).toBe("API_KEY_REQUIRED");
  });

  it("POST /api/jobs/analyze blocks with 403 API_KEY_REQUIRED when queued jobs exceed remaining free analyses", async () => {
    process.env.GOOGLE_AI_API_KEY = "admin-test-key";
    mockAuth.mockResolvedValueOnce({ user: { id: "user-1-left" } });
    mockAccountFindUnique.mockResolvedValueOnce({
      encryptedGoogleApiKey: null,
      freeAnalysesUsed: 1,
    });

    const { POST } = await import("@/app/api/jobs/analyze/route");
    const req = new Request("https://joblens.neuraldev.in/api/jobs/analyze", {
      method: "POST",
      body: JSON.stringify({
        resumeId: "res-1",
        rawInput:
          "https://www.linkedin.com/jobs/view/1/\n---\nhttps://www.linkedin.com/jobs/view/2/",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.code).toBe("API_KEY_REQUIRED");
  });

  it("POST /api/account/test-key rejects unauthenticated requests with 401", async () => {
    mockAuth.mockResolvedValueOnce(null);
    const { POST } = await import("@/app/api/account/test-key/route");
    const req = new Request("https://joblens.neuraldev.in/api/account/test-key", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("POST /api/jobs/chat rejects unauthenticated requests with 401", async () => {
    mockAuth.mockResolvedValueOnce(null);
    const { POST } = await import("@/app/api/jobs/chat/route");
    const req = new Request("https://joblens.neuraldev.in/api/jobs/chat", {
      method: "POST",
      body: JSON.stringify({ analysisId: "a1", message: "hello" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("GET /api/extension/session returns 401 when unauthenticated", async () => {
    mockAuth.mockResolvedValueOnce(null);
    const { GET } = await import("@/app/api/extension/session/route");
    const res = await GET();
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.authenticated).toBe(false);
  });

  it("POST /api/extension/jobs rejects unauthenticated requests with 401", async () => {
    mockAuth.mockResolvedValueOnce(null);
    const { POST } = await import("@/app/api/extension/jobs/route");
    const req = new Request("https://joblens.neuraldev.in/api/extension/jobs", {
      method: "POST",
      body: JSON.stringify({
        title: "Software Engineer",
        description: "A".repeat(80),
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });
});

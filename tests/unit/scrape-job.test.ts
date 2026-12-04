import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/gemini", () => ({
  invokeGemini: vi.fn(),
  extractJsonFromModelText: vi.fn(),
}));

vi.mock("@/lib/redis", () => ({
  getRedisClient: () => null,
}));

import { parseJobInputs } from "@/agent/tools/scrape-job";

describe("scrape-job parseJobInputs", () => {
  it("returns empty array for blank input", () => {
    expect(parseJobInputs("   \n  ")).toEqual([]);
  });

  it("splits multiple job URLs separated by newlines", () => {
    const input = [
      "https://www.linkedin.com/jobs/view/4477773259/",
      "https://boards.greenhouse.io/acme/jobs/12345",
    ].join("\n");

    expect(parseJobInputs(input)).toEqual([
      "https://www.linkedin.com/jobs/view/4477773259/",
      "https://boards.greenhouse.io/acme/jobs/12345",
    ]);
  });

  it("splits multiple pasted job descriptions delimited by ---", () => {
    const input = "Backend Engineer\nPython & Go\n---\nFrontend Engineer\nReact";
    expect(parseJobInputs(input)).toEqual([
      "Backend Engineer\nPython & Go",
      "Frontend Engineer\nReact",
    ]);
  });

  it("treats a multi-line single job description without --- as one entry", () => {
    const input = "Senior Engineer\nRequirements:\n- TypeScript\n- PostgreSQL";
    expect(parseJobInputs(input)).toEqual([input]);
  });
});

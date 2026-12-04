import { describe, expect, it } from "vitest";
import { validateJobUrl } from "@/lib/url-validator";

describe("url-validator", () => {
  it("accepts valid LinkedIn and ATS job posting URLs", () => {
    for (const url of [
      "https://www.linkedin.com/jobs/view/4477773259/",
      "https://boards.greenhouse.io/acme/jobs/12345",
      "https://jobs.lever.co/stripe/abc-123",
      "https://jobs.ashbyhq.com/linear/role-1",
    ]) {
      expect(validateJobUrl(url).valid).toBe(true);
    }
  });

  it("rejects non-job consumer domains", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://www.instagram.com/p/123",
      "https://www.amazon.in/dp/B000123",
      "https://en.wikipedia.org/wiki/Software_engineering",
    ]) {
      const res = validateJobUrl(url);
      expect(res.valid).toBe(false);
    }
  });

  it("rejects private/local URLs and malformed URLs", () => {
    expect(validateJobUrl("not a url").valid).toBe(false);
    expect(validateJobUrl("http://192.168.0.137:3000/job").valid).toBe(false);
    expect(validateJobUrl("http://localhost:3000/job").valid).toBe(false);
  });
});

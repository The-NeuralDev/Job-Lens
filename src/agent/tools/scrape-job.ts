import crypto from "crypto";
import * as cheerio from "cheerio";
import { extractJsonFromModelText, invokeGemini } from "@/lib/gemini";
import { getRedisClient } from "@/lib/redis";
import { assertSafePublicUrl } from "@/lib/ssrf-guard";
import { validateJobUrl } from "@/lib/url-validator";
import type { ScrapedJob } from "@/types/job";

const URL_REGEX = /^https?:\/\/\S+$/i;

const JOB_SIGNAL_KEYWORDS = [
  "responsibilities",
  "qualifications",
  "requirements",
  "experience",
  "skills",
  "apply",
  "full-time",
  "part-time",
  "remote",
  "hybrid",
  "salary",
  "compensation",
  "career",
  "role",
  "position",
  "benefits",
];

const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
  Referer: "https://www.google.com/",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "cross-site",
  "Upgrade-Insecure-Requests": "1",
};

export function parseJobInputs(rawInput: string): string[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  if (trimmed.includes("\n---")) {
    return trimmed
      .split(/\n-{3,}\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length > 0 && lines.every((l) => URL_REGEX.test(l))) {
    return lines;
  }

  return [trimmed];
}

function extractLinkedInJobId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.includes("linkedin.com")) return null;

    const currentJobId = parsed.searchParams.get("currentJobId");
    if (currentJobId && /^\d+$/.test(currentJobId)) {
      return currentJobId;
    }

    const viewMatch = parsed.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d+)/);
    if (viewMatch?.[1]) {
      return viewMatch[1];
    }

    const anyDigits = parsed.pathname.match(/(\d{7,12})/);
    return anyDigits?.[1] ?? null;
  } catch {
    return null;
  }
}

async function fetchHtmlWithRetry(
  url: string,
  retries = 2
): Promise<{ ok: boolean; status: number; text: string }> {
  let lastStatus = 0;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: BROWSER_HEADERS,
        redirect: "follow",
      });
      clearTimeout(timeout);
      lastStatus = res.status;

      if (res.ok) {
        const text = await res.text();
        return { ok: true, status: res.status, text };
      }

      if (res.status === 429 && attempt < retries) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }

      return { ok: false, status: res.status, text: "" };
    } catch {
      clearTimeout(timeout);
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        continue;
      }
    }
  }

  return { ok: false, status: lastStatus, text: "" };
}

function extractTextFromHtml(html: string): {
  title: string;
  company: string;
  location: string;
  descriptionBody: string;
  combinedText: string;
  hasJobPostingSchema: boolean;
} {
  const $ = cheerio.load(html);

  let jsonLdText = "";
  $('script[type="application/ld+json"]').each((_, el) => {
    const txt = $(el).html();
    if (txt && txt.includes("JobPosting")) {
      jsonLdText += txt + "\n";
    }
  });

  const title =
    $("h2.top-card-layout__title").text().trim() ||
    $("h1.top-card-layout__title").text().trim() ||
    $("h1.topcard__title").text().trim() ||
    $("h1").first().text().trim();

  const company =
    $("a.topcard__org-name-link").text().trim() ||
    $(".topcard__flavor").first().text().trim() ||
    $('[data-tracking-control-name="public_jobs_topcard-org-name"]')
      .text()
      .trim();

  const location = $(".topcard__flavor--bullet").first().text().trim() || "";

  const descriptionBody =
    $(".show-more-less-html__markup").text().trim() ||
    $(".description__text").text().trim() ||
    $("main").text().trim() ||
    $("body").text().trim();

  const combinedText = [
    title ? `Title: ${title}` : "",
    company ? `Company: ${company}` : "",
    location ? `Location: ${location}` : "",
    jsonLdText ? `Structured Data: ${jsonLdText}` : "",
    descriptionBody ? `Description:\n${descriptionBody}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    title,
    company,
    location,
    descriptionBody,
    combinedText,
    hasJobPostingSchema: jsonLdText.length > 0,
  };
}

function passesJobKeywordGate(text: string): boolean {
  if (text.trim().length < 150) return false;
  const lower = text.toLowerCase();
  let matches = 0;
  for (const kw of JOB_SIGNAL_KEYWORDS) {
    if (lower.includes(kw)) {
      matches++;
      if (matches >= 2) return true;
    }
  }
  return false;
}

function buildRejectedJob(url: string | undefined, reason: string): ScrapedJob {
  return {
    url,
    sourceType: url ? "url" : "text",
    title: "Invalid Job Link",
    company: "Rejected",
    location: "",
    requiredSkills: [],
    preferredSkills: [],
    responsibilities: [],
    description: reason,
    scrapeStatus: "rejected",
    scrapeError: reason,
  };
}

interface GeminiJobClassification {
  isJobPosting: boolean;
  rejectionReason?: string;
  title: string;
  company: string;
  location: string;
  employmentType?: string;
  seniorityLevel?: string;
  salaryRange?: string;
  requiredYearsExperience?: number;
  requiredSkills: string[];
  preferredSkills: string[];
  responsibilities: string[];
  description: string;
}

async function structureJobWithGemini(
  rawText: string,
  meta: {
    url?: string;
    sourceType: "url" | "text";
    scrapeStatus: ScrapedJob["scrapeStatus"];
    scrapeError?: string;
  }
): Promise<ScrapedJob> {
  const prompt = `You are a strict webpage classifier and structured job-posting extractor.
First, determine if the text below is genuinely a **single job posting / role description** (versus a company homepage, multi-job search results list, news article, blog post, product page, profile, or login page).

Return ONLY valid JSON (no markdown):
{
  "isJobPosting": true,
  "rejectionReason": "Brief 1-sentence reason if isJobPosting is false, otherwise empty string",
  "title": "Job Title",
  "company": "Company Name",
  "location": "Location or Remote",
  "employmentType": "Full-time / Contract / etc.",
  "seniorityLevel": "Mid / Senior / Staff / etc.",
  "salaryRange": "Salary if mentioned or empty string",
  "requiredYearsExperience": 0,
  "requiredSkills": ["skill1", "skill2"],
  "preferredSkills": ["skill1"],
  "responsibilities": ["resp1", "resp2"],
  "description": "Clean concise summary of the full job description"
}

If "isJobPosting" is false, explain clearly in "rejectionReason" what the page appears to be instead.

Content:
"""
${rawText.slice(0, 16000)}
"""`;

  const content = await invokeGemini(prompt, { temperature: 0.1 });
  const parsed = extractJsonFromModelText<GeminiJobClassification>(content);

  if (!parsed.isJobPosting) {
    return buildRejectedJob(
      meta.url,
      parsed.rejectionReason ||
        "This webpage does not appear to be a valid job posting."
    );
  }

  return {
    title: parsed.title,
    company: parsed.company,
    location: parsed.location,
    employmentType: parsed.employmentType,
    seniorityLevel: parsed.seniorityLevel,
    salaryRange: parsed.salaryRange,
    requiredYearsExperience: parsed.requiredYearsExperience,
    requiredSkills: parsed.requiredSkills ?? [],
    preferredSkills: parsed.preferredSkills ?? [],
    responsibilities: parsed.responsibilities ?? [],
    description: parsed.description,
    url: meta.url,
    sourceType: meta.sourceType,
    scrapeStatus: meta.scrapeStatus,
    scrapeError: meta.scrapeError,
  };
}

export async function scrapeJobEntry(entry: string): Promise<ScrapedJob> {
  const isUrl = URL_REGEX.test(entry.trim());

  if (!isUrl) {
    if (!passesJobKeywordGate(entry)) {
      return buildRejectedJob(
        undefined,
        "The pasted text does not appear to be a valid job description."
      );
    }
    return structureJobWithGemini(entry, {
      sourceType: "text",
      scrapeStatus: "success",
    });
  }

  const url = entry.trim();

  // Layer 1: URL hygiene, SSRF guard & non-job domain blocklist
  const urlCheck = validateJobUrl(url);
  if (!urlCheck.valid) {
    return buildRejectedJob(url, urlCheck.reason || "Invalid job URL.");
  }

  try {
    await assertSafePublicUrl(url);
  } catch (err) {
    return buildRejectedJob(
      url,
      err instanceof Error ? err.message : "Unsafe or private URL."
    );
  }

  // Redis L2 Scrape Cache (24h TTL per URL)
  const cacheKey = `scrape:${crypto.createHash("sha256").update(url).digest("hex")}`;
  const redis = getRedisClient();
  if (redis) {
    try {
      if (redis.status === "wait") {
        await redis.connect();
      }
      const cached = await redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached) as ScrapedJob;
      }
    } catch {
      // Cache miss or Redis unavailable — continue with live scrape
    }
  }

  const linkedInJobId = extractLinkedInJobId(url);
  let lastStatus = 0;
  let scrapedPayload: {
    text: string;
    scrapeStatus: ScrapedJob["scrapeStatus"];
    hasJobPostingSchema: boolean;
  } | null = null;

  try {
    // Strategy 1: LinkedIn public guest jobPosting API
    if (linkedInJobId) {
      const guestUrl = `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${linkedInJobId}`;
      const guestRes = await fetchHtmlWithRetry(guestUrl, 2);
      lastStatus = guestRes.status;

      if (guestRes.ok && guestRes.text.length > 200) {
        const extracted = extractTextFromHtml(guestRes.text);
        if (extracted.descriptionBody.length > 150) {
          scrapedPayload = {
            text: extracted.combinedText,
            scrapeStatus: "success",
            hasJobPostingSchema: extracted.hasJobPostingSchema,
          };
        }
      }
    }

    // Strategy 2: Direct URL fetch with browser headers + backoff
    if (!scrapedPayload) {
      const directRes = await fetchHtmlWithRetry(url, 2);
      lastStatus = directRes.status || lastStatus;

      if (directRes.ok && directRes.text.length > 200) {
        const extracted = extractTextFromHtml(directRes.text);
        const looksBlocked =
          extracted.combinedText.length < 200 ||
          /authwall|sign in to linkedin|join linkedin/i.test(
            extracted.combinedText.slice(0, 600)
          );

        if (!looksBlocked && extracted.descriptionBody.length >= 150) {
          scrapedPayload = {
            text: extracted.combinedText,
            scrapeStatus: "success",
            hasJobPostingSchema: extracted.hasJobPostingSchema,
          };
        }
      }
    }

    // Strategy 3: Free Jina Reader fallback for JS-rendered career sites
    if (!scrapedPayload) {
      const jinaRes = await fetchHtmlWithRetry(`https://r.jina.ai/${url}`, 1);
      if (
        jinaRes.ok &&
        jinaRes.text.length > 300 &&
        !/sign in|authwall|429 Too Many Requests/i.test(
          jinaRes.text.slice(0, 500)
        )
      ) {
        scrapedPayload = {
          text: jinaRes.text,
          scrapeStatus: "partial",
          hasJobPostingSchema: false,
        };
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Network error";
    return {
      url,
      sourceType: "url",
      title: "Scrape Failed",
      company: "Unknown",
      location: "Unknown",
      requiredSkills: [],
      preferredSkills: [],
      responsibilities: [],
      description: `Could not fetch ${url} (${message}). Paste the job description text directly to analyze it.`,
      scrapeStatus: "fallback",
      scrapeError: message,
    };
  }

  if (scrapedPayload) {
    // Layer 2: Pre-LLM Cheerio schema & keyword gate
    if (
      !scrapedPayload.hasJobPostingSchema &&
      !passesJobKeywordGate(scrapedPayload.text)
    ) {
      return buildRejectedJob(
        url,
        "This webpage does not appear to contain a job description."
      );
    }

    // Layer 3: Single-pass Gemini classification + extraction
    const structured = await structureJobWithGemini(scrapedPayload.text, {
      url,
      sourceType: "url",
      scrapeStatus: scrapedPayload.scrapeStatus,
    });

    if (
      redis &&
      (structured.scrapeStatus === "success" ||
        structured.scrapeStatus === "partial")
    ) {
      try {
        await redis.setex(cacheKey, 60 * 60 * 24, JSON.stringify(structured));
      } catch {
        // Non-fatal
      }
    }

    return structured;
  }

  return {
    url,
    sourceType: "url",
    title: `Unable to scrape URL (HTTP ${lastStatus || "Blocked"})`,
    company: "Unknown",
    location: "Unknown",
    requiredSkills: [],
    preferredSkills: [],
    responsibilities: [],
    description: `The target site returned HTTP ${lastStatus || "blocked"} across direct and guest endpoints. Paste the full job description text directly for accurate analysis.`,
    scrapeStatus: "fallback",
    scrapeError: `HTTP ${lastStatus || "Blocked"} — paste job description text directly`,
  };
}

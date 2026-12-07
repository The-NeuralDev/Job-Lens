import * as cheerio from "cheerio";
import { extractJsonFromModelText, invokeGemini } from "@/lib/gemini";

export interface ExtensionPageSnapshot {
  url?: string;
  pageTitle?: string;
  source?: string;
  jsonLd?: unknown[];
  rawHtml?: string;
  rawText?: string;
}

export interface ExtractedExtensionJob {
  isJobPosting: boolean;
  rejectionReason?: string;
  title: string;
  company: string;
  location: string;
  employmentType: string;
  seniorityLevel: string;
  salaryRange: string;
  requiredYearsExperience: number;
  requiredSkills: string[];
  preferredSkills: string[];
  responsibilities: string[];
  description: string;
}

export function buildCheerioSnapshotJson(snapshot: ExtensionPageSnapshot) {
  let headings: string[] = [];
  let cheerioText = "";

  if (snapshot.rawHtml) {
    const $ = cheerio.load(snapshot.rawHtml);
    $(
      "script, style, noscript, svg, iframe, nav, footer, aside, [aria-label*='notification' i], [aria-label*='messaging' i]"
    ).remove();

    headings = $("h1, h2, h3")
      .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
      .get()
      .filter((t) => t.length > 1 && t.length < 200)
      .slice(0, 20);

    cheerioText = $("body")
      .text()
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  const combinedText = (
    cheerioText.length >= (snapshot.rawText?.length ?? 0) * 0.5 &&
    cheerioText.length > 100
      ? cheerioText
      : snapshot.rawText || cheerioText
  ).slice(0, 40000);

  return {
    url: snapshot.url || "",
    source: snapshot.source || "Web Page",
    pageTitle: snapshot.pageTitle || "",
    headings,
    jsonLd: Array.isArray(snapshot.jsonLd) ? snapshot.jsonLd.slice(0, 3) : [],
    contentText: combinedText,
  };
}

function extractVerbatimJsonLdDescription(jsonLd: unknown[]): string {
  for (const item of jsonLd) {
    if (
      item &&
      typeof item === "object" &&
      "description" in item &&
      typeof (item as { description?: unknown }).description === "string"
    ) {
      const rawDesc = (item as { description: string }).description;
      const $ = cheerio.load(rawDesc);
      const cleanDesc = $.text()
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (cleanDesc.length >= 200) {
        return cleanDesc;
      }
    }
  }
  return "";
}

function extractStructuredJsonLdJob(
  jsonLd: unknown[],
  fallbackUrl?: string
): ExtractedExtensionJob | null {
  for (const item of jsonLd) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (obj["@type"] !== "JobPosting") continue;

    const title = typeof obj.title === "string" ? obj.title.trim() : "";
    const org = obj.hiringOrganization as Record<string, unknown> | undefined;
    const company =
      org && typeof org.name === "string" ? org.name.trim() : "";
    const rawDesc =
      typeof obj.description === "string" ? obj.description : "";

    let location = "";
    const locObj = Array.isArray(obj.jobLocation)
      ? (obj.jobLocation[0] as Record<string, unknown> | undefined)
      : (obj.jobLocation as Record<string, unknown> | undefined);
    const addr = locObj?.address as Record<string, unknown> | undefined;
    if (addr) {
      location = [addr.addressLocality, addr.addressRegion, addr.addressCountry]
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(", ");
    }

    const $ = cheerio.load(rawDesc);
    const cleanDesc = $.text()
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (title && company && cleanDesc.length >= 200) {
      return {
        isJobPosting: true,
        rejectionReason: "",
        title,
        company,
        location: location || "Not specified",
        employmentType:
          typeof obj.employmentType === "string"
            ? obj.employmentType
            : "Not specified",
        seniorityLevel: "Not specified",
        salaryRange: "",
        requiredYearsExperience: 0,
        requiredSkills: [],
        preferredSkills: [],
        responsibilities: [],
        description: cleanDesc,
      };
    }
  }
  void fallbackUrl;
  return null;
}

export async function extractJobFromSnapshotWithLLM(
  snapshot: ExtensionPageSnapshot
): Promise<ExtractedExtensionJob> {
  const structuredInput = buildCheerioSnapshotJson(snapshot);

  // Instant 0ms fast-path when Schema.org JobPosting JSON-LD is already complete
  const jsonLdFast = extractStructuredJsonLdJob(
    structuredInput.jsonLd,
    snapshot.url
  );
  if (jsonLdFast) {
    return jsonLdFast;
  }

  const prompt = `You are a strict job-posting parser. Given a JSON snapshot extracted via Cheerio from a browser tab, extract the exact structured metadata for the job posting.

Ignore browser navigation bars, notification counts (e.g. "0 notifications"), messaging widgets, company social feed posts, or unrelated sidebar job cards. Focus strictly on the primary job posting being viewed.

Return ONLY valid JSON matching this schema:
{
  "isJobPosting": true,
  "rejectionReason": "Brief reason if not a job posting, else empty string",
  "title": "Exact job title (e.g. Software Engineer II — Agentic AI Foundations)",
  "company": "Exact hiring company name",
  "location": "Job location (e.g. Toronto, ON or Remote)",
  "employmentType": "Full-time / Contract / Part-time / Internship / Not specified",
  "seniorityLevel": "Junior / Mid / Senior / Staff / Not specified",
  "salaryRange": "Salary range if present, else empty string",
  "requiredYearsExperience": 0,
  "requiredSkills": ["skill1", "skill2"],
  "preferredSkills": ["skill1"],
  "responsibilities": ["responsibility 1", "responsibility 2"]
}

Page JSON Snapshot:
${JSON.stringify(
  {
    ...structuredInput,
    contentText: structuredInput.contentText.slice(0, 5000),
  },
  null,
  2
)}`;

  const responseText = await invokeGemini(prompt, { temperature: 0.1 });
  const parsed = extractJsonFromModelText<ExtractedExtensionJob>(responseText);

  const jsonLdDescription = extractVerbatimJsonLdDescription(
    structuredInput.jsonLd
  );
  const fullDescription =
    jsonLdDescription || structuredInput.contentText || "";

  return {
    isJobPosting: parsed.isJobPosting !== false,
    rejectionReason: parsed.rejectionReason || "",
    title: parsed.title?.trim() || snapshot.pageTitle?.trim() || "Unknown Role",
    company: parsed.company?.trim() || "Unknown Company",
    location: parsed.location?.trim() || "Not specified",
    employmentType: parsed.employmentType?.trim() || "Not specified",
    seniorityLevel: parsed.seniorityLevel?.trim() || "Not specified",
    salaryRange: parsed.salaryRange?.trim() || "",
    requiredYearsExperience: Number(parsed.requiredYearsExperience) || 0,
    requiredSkills: Array.isArray(parsed.requiredSkills)
      ? parsed.requiredSkills
      : [],
    preferredSkills: Array.isArray(parsed.preferredSkills)
      ? parsed.preferredSkills
      : [],
    responsibilities: Array.isArray(parsed.responsibilities)
      ? parsed.responsibilities
      : [],
    description: fullDescription,
  };
}

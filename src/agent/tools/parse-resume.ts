import { extractJsonFromModelText, invokeGemini } from "@/lib/gemini";
import type { ParsedResume } from "@/types/resume";

export interface ResumeValidationResult {
  isResume: boolean;
  reason: string;
  parsed?: ParsedResume;
}

export async function validateAndParseResume(
  rawText: string
): Promise<ResumeValidationResult> {
  const prompt = `You are a strict document classifier and expert resume parser.
First, determine whether the following PDF text is genuinely a **candidate's resume or CV** (containing career/work history, skills, education, or professional profile) versus any other document (such as an invoice, receipt, bank statement, article, book, ticket, job description, or random text).

Return ONLY valid JSON matching this exact schema (no markdown, no explanation):
{
  "isResume": true,
  "reason": "Brief 1-sentence explanation if isResume is false, otherwise empty string",
  "parsed": {
    "name": "string",
    "email": "string or empty",
    "phone": "string or empty",
    "location": "string or empty",
    "linkedin": "string or empty",
    "github": "string or empty",
    "website": "string or empty",
    "summary": "2-3 sentence professional summary",
    "skills": ["skill1", "skill2"],
    "totalYearsExperience": 0,
    "experience": [
      {
        "company": "string",
        "title": "string",
        "location": "string",
        "startDate": "string",
        "endDate": "string",
        "bullets": ["achievement 1", "achievement 2"]
      }
    ],
    "education": [
      {
        "institution": "string",
        "degree": "string",
        "field": "string",
        "graduationDate": "string"
      }
    ],
    "projects": [
      {
        "name": "string",
        "description": "string",
        "technologies": ["tech1"]
      }
    ],
    "certifications": ["cert1"]
  }
}

If "isResume" is false, set "parsed" to null and explain clearly in "reason" what the document appears to be instead (e.g. "This appears to be a job posting rather than a personal resume" or "This appears to be an invoice/receipt").

Document text:
"""
${rawText.slice(0, 18000)}
"""`;

  const content = await invokeGemini(prompt, { temperature: 0.1 });
  return extractJsonFromModelText<ResumeValidationResult>(content);
}

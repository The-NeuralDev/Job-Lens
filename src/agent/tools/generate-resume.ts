import { extractJsonFromModelText, invokeGemini } from "@/lib/gemini";
import type { ParsedResume } from "@/types/resume";
import type { ScrapedJob } from "@/types/job";

export async function generateTailoredResume(params: {
  resumeText: string;
  job: ScrapedJob;
  missingSkills: string[];
  recommendations: string[];
}): Promise<ParsedResume> {
  const prompt = `You are an elite executive resume writer and ATS optimization specialist.
Rewrite and tailor the candidate's resume specifically for the target job below.

CRITICAL CONSTRAINTS:
1. NEVER fabricate employers, degrees, or fake experience. Only reframe, highlight, and quantify real experience from the candidate's resume to align with the job description.
2. The resulting resume MUST fit comfortably within **2 A4 pages** when rendered:
   - Summary: max 3 concise sentences.
   - Skills: max 18 most relevant skills, prioritized by the JD.
   - Experience: up to 4 most recent/relevant roles, max 3-4 punchy, quantified bullets per role (each bullet <= 24 words).
   - Projects: up to 2 relevant projects (optional if experience fills 2 pages).
3. Return ONLY valid JSON matching this exact schema (no markdown):
{
  "name": "string",
  "email": "string",
  "phone": "string",
  "location": "string",
  "linkedin": "string",
  "github": "string",
  "website": "string",
  "summary": "Tailored 2-3 sentence summary aligned to the target role",
  "skills": ["skill1", "skill2"],
  "totalYearsExperience": 0,
  "experience": [
    {
      "company": "string",
      "title": "string",
      "location": "string",
      "startDate": "string",
      "endDate": "string",
      "bullets": ["Quantified, JD-aligned bullet 1", "Bullet 2"]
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
      "description": "Concise 1-2 line description",
      "technologies": ["tech1"]
    }
  ],
  "certifications": ["cert1"]
}

Candidate Resume:
"""
${params.resumeText.slice(0, 14000)}
"""

Target Job:
Title: ${params.job.title}
Company: ${params.job.company}
Required Skills: ${params.job.requiredSkills.join(", ")}
Missing Skills to address honestly if candidate has adjacent experience: ${params.missingSkills.join(", ")}
Recommendations: ${params.recommendations.join("; ")}
Description:
"""
${params.job.description.slice(0, 6000)}
"""`;

  const content = await invokeGemini(prompt, { temperature: 0.3 });

  return extractJsonFromModelText<ParsedResume>(content);
}

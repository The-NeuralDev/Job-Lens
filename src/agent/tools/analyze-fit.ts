import { extractJsonFromModelText, invokeGemini } from "@/lib/gemini";
import type { ScrapedJob } from "@/types/job";
import type { JobAnalysisResult } from "@/types/analysis";

export async function analyzeJobFit(
  resumeText: string,
  job: ScrapedJob
): Promise<JobAnalysisResult> {
  if (job.scrapeStatus === "fallback") {
    return {
      job,
      selectionProbability: 0,
      rejectionProbability: 100,
      fitGrade: "F",
      matchedSkills: [],
      missingSkills: [],
      partialSkills: [],
      experienceMatch: {
        requiredYears: 0,
        candidateYears: 0,
        assessment: "Job description could not be scraped from this URL.",
      },
      strengths: [],
      redFlags: [job.scrapeError || "Scraping blocked by target site"],
      recommendations: [
        "Copy and paste the full job description text directly into the left panel and re-run analysis.",
      ],
      executiveSummary:
        "I could not scrape this URL automatically. Please paste the job description text so I can analyze your fit.",
    };
  }

  const prompt = `You are a senior technical recruiter, career coach, and global tech immigration advisor speaking directly to the candidate.

Compare the candidate's resume against the job posting below. Be realistic, specific, and objective.

CRITICAL TONE RULE:
- ALWAYS address the candidate directly in the **second person** ("You", "you", "your").
- NEVER refer to the candidate in the third person or by their name (for example, write "You are an exceptionally strong fit..." instead of "John is...", and "While you lack..." instead of "While he/she lacks...").

IMMIGRATION, WORK PERMIT & LOCATION RULE:
- Compare the candidate's current country/city (inferred from their resume) against the job's location/country.
- Evaluate whether the role requires a work permit / visa sponsorship, whether the job posting mentions sponsorship or local-only eligibility, and factor current immigration/visa rules and recent policy trends for that destination country (e.g., US H-1B lottery/caps & prevailing wage rules, Canada LMIA / Express Entry / Global Talent Stream tightening, UK Skilled Worker salary thresholds, EU Blue Card, or domestic/local work authorization if in the same country).
- Factor cross-border visa/relocation friction realistically into selectionProbability and rejectionProbability (e.g., if applying internationally without explicit sponsorship mentioned, explain that risk clearly).

Return ONLY valid JSON matching this exact schema (no markdown):
{
  "selectionProbability": 72,
  "rejectionProbability": 28,
  "fitGrade": "B",
  "matchedSkills": ["TypeScript", "React", "Next.js"],
  "missingSkills": ["Kubernetes", "Go"],
  "partialSkills": ["AWS (you have S3/EC2, JD asks for EKS)"],
  "experienceMatch": {
    "requiredYears": 5,
    "candidateYears": 4,
    "assessment": "Short 1-sentence second-person assessment of your experience level fit"
  },
  "immigrationAndWorkAuth": {
    "candidateLocation": "City, Country from resume",
    "jobLocation": "City, Country from job",
    "requiresSponsorship": false,
    "visaCategory": "e.g. Domestic (No Visa Required) / Canada LMIA or GTS / US H-1B / UK Skilled Worker",
    "policyAndNewsNotes": "2-3 sentences in second person explaining work permit requirements, whether the JD mentions sponsorship, and relevant immigration/visa policy context for that country.",
    "riskLevel": "Low"
  },
  "strengths": ["Second-person strength bullet 1", "Second-person strength bullet 2"],
  "redFlags": ["Second-person concern or risk 1"],
  "recommendations": ["Specific second-person action to improve your odds 1", "Action 2"],
  "executiveSummary": "2-3 sentence candid summary speaking directly to the user ('You are...', 'Your background in...')"
}

Rules:
- selectionProbability + rejectionProbability MUST equal 100.
- fitGrade must be one of "A", "B", "C", "D", "F".
- riskLevel must be one of "Low", "Medium", "High".

Candidate Resume:
"""
${resumeText.slice(0, 14000)}
"""

Job Posting:
Title: ${job.title}
Company: ${job.company}
Location: ${job.location}
Required Skills: ${job.requiredSkills.join(", ")}
Preferred Skills: ${job.preferredSkills.join(", ")}
Description:
"""
${job.description.slice(0, 8000)}
"""`;

  const content = await invokeGemini(prompt, { temperature: 0.2 });

  const parsed =
    extractJsonFromModelText<Partial<Omit<JobAnalysisResult, "job">>>(content);

  const rawSel = Number(parsed?.selectionProbability);
  const sel = Number.isFinite(rawSel)
    ? Math.max(0, Math.min(100, Math.round(rawSel)))
    : 50;
  const rej = 100 - sel;

  const validGrades = new Set(["A", "B", "C", "D", "F"]);
  const fitGrade =
    typeof parsed?.fitGrade === "string" && validGrades.has(parsed.fitGrade)
      ? (parsed.fitGrade as JobAnalysisResult["fitGrade"])
      : sel >= 80
        ? "A"
        : sel >= 65
          ? "B"
          : sel >= 50
            ? "C"
            : sel >= 35
              ? "D"
              : "F";

  return {
    selectionProbability: sel,
    rejectionProbability: rej,
    fitGrade,
    matchedSkills: Array.isArray(parsed?.matchedSkills)
      ? parsed.matchedSkills
      : [],
    missingSkills: Array.isArray(parsed?.missingSkills)
      ? parsed.missingSkills
      : [],
    partialSkills: Array.isArray(parsed?.partialSkills)
      ? parsed.partialSkills
      : [],
    experienceMatch: parsed?.experienceMatch ?? {
      requiredYears: 0,
      candidateYears: 0,
      assessment: "",
    },
    immigrationAndWorkAuth: parsed?.immigrationAndWorkAuth,
    strengths: Array.isArray(parsed?.strengths) ? parsed.strengths : [],
    redFlags: Array.isArray(parsed?.redFlags) ? parsed.redFlags : [],
    recommendations: Array.isArray(parsed?.recommendations)
      ? parsed.recommendations
      : [],
    executiveSummary:
      typeof parsed?.executiveSummary === "string"
        ? parsed.executiveSummary
        : "",
    job,
  };
}

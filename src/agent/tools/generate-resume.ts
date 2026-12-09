import { extractJsonFromModelText, invokeGemini } from "@/lib/gemini";
import type {
  ParsedResume,
  ResumeComparisonReport,
  ResumePageTarget,
  ResumePrincipleEntry,
  TailoringTone,
} from "@/types/resume";
import type { ScrapedJob } from "@/types/job";

export interface TailoredResumeResult {
  resume: ParsedResume;
  comparison: ResumeComparisonReport;
  principlesApplied: ResumePrincipleEntry[];
}

function gradeFromScore(score: number): string {
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 50) return "C";
  return "D";
}

function countResumeWords(resume: ParsedResume): number {
  const parts: string[] = [
    resume.summary || "",
    ...(resume.skills || []),
    ...(resume.certifications || []),
  ];
  for (const exp of resume.experience || []) {
    parts.push(exp.title || "", exp.company || "", ...(exp.bullets || []));
  }
  for (const proj of resume.projects || []) {
    parts.push(
      proj.name || "",
      proj.description || "",
      ...(proj.bullets || []),
      ...(proj.technologies || [])
    );
  }
  for (const edu of resume.education || []) {
    parts.push(edu.degree || "", edu.field || "", edu.institution || "");
  }
  return parts
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

const DEFAULT_PRINCIPLES: ResumePrincipleEntry[] = [
  {
    category: "Impact & F-Pattern",
    principle: "Action Verb + Task + Measurable Result",
    appliedHow:
      "Reframed experience bullets to lead with strong action verbs and quantified outcomes, placing the highest-impact metric first.",
    impact: "Captures recruiter attention during the critical 10-second F-pattern scan.",
  },
  {
    category: "ATS Optimization",
    principle: "90/10 Keyword Alignment + Acronyms & Full Terms",
    appliedHow:
      "Preserved 90% of your authentic career history while weaving 10% exact job-description terms and spelled-out acronyms into Skills and Work Experience.",
    impact: "Maximizes automated ATS parser match rate without sacrificing authenticity.",
  },
  {
    category: "Clean & Scannable",
    principle: "Single-Column Structure & Standard Headings",
    appliedHow:
      "Structured content under standard ATS headings (Professional Summary, Work Experience, Skills, Projects, Education) for clean text-selectable PDF export.",
    impact: "Prevents legacy ATS parsing errors caused by multi-column tables or graphics.",
  },
  {
    category: "Final Polish",
    principle: "Zero Fluff, High-Value Links & Natural Voice",
    appliedHow:
      "Eliminated generic buzzwords in favor of concrete evidence, preserved LinkedIn/GitHub links, and ensured natural, typo-free phrasing.",
    impact: "Builds immediate technical credibility with hiring managers.",
  },
];

export async function generateTailoredResume(params: {
  resumeText: string;
  job: ScrapedJob;
  missingSkills: string[];
  recommendations: string[];
  originalScore?: number;
  originalGrade?: string;
  tone?: TailoringTone;
  customKeywords?: string;
  pageTarget?: ResumePageTarget;
}): Promise<TailoredResumeResult> {
  const baselineScore = Math.max(0, Math.min(100, params.originalScore ?? 50));
  const baselineGrade = params.originalGrade || gradeFromScore(baselineScore);
  const pageTarget: ResumePageTarget = params.pageTarget === 1 ? 1 : 2;

  const toneInstruction =
    params.tone === "technical"
      ? "Emphasize system architecture, engineering depth, tech stack precision, and scalability metrics."
      : params.tone === "leadership"
        ? "Emphasize cross-functional leadership, ownership, mentoring, architectural decisions, and business impact."
        : params.tone === "ats-max"
          ? "Maximize exact ATS keyword density and verbatim phrasing from the job description while staying 100% truthful."
          : "Balance technical depth, quantified impact, and natural ATS keyword alignment.";

  const lengthRules =
    pageTarget === 1
      ? `4. **Target Strictly 1 A4 Page (280–380 Words — Ruthlessly Curated High-Match Points)**:
   - Shred down non-essential or low-relevance details! Keep ONLY the highest-matching, highest-impact points for this specific job so it fits **strictly on 1 A4 page** (~280 to 380 words total — NEVER spill onto page 2):
   - Summary: **2 crisp sentences max** (~35–45 words) highlighting current title, years of experience, top hard skills, and biggest win.
   - Skills: **10–14 highest-matching ATS skills ONLY** (drop peripheral skills).
   - Work Experience: **Top 2–3 most relevant roles ONLY**, with **2–3 highest-matching, metric-backed bullets per role** (14–20 words each).
   - Projects: **At most 1 top-matching project** (1 short 1-line description, NO project bullets) — omit projects if 3 roles already provide strong coverage.
   - Education: Concise degree entries (do NOT repeat the degree name inside \`field\`).`
      : `4. **Target 2 FULL A4 Pages (950–1,200 Words — Comprehensive & Deeply Detailed)**:
   - This is a **2-page executive/technical resume**. Include rich, comprehensive, ATS-parseable detail so that **Page 1 and Page 2 are both genuinely filled** (~950 to 1,200 words total):
   - Summary: 4–5 strong, keyword-aligned sentences (~80–100 words) highlighting title, years of experience, architectural breadth, core hard skills, and top career wins.
   - Skills: 24–30 exact ATS-friendly technical & domain skills (prioritize JD keywords first).
   - Work Experience: Include ALL real roles from the candidate's resume (up to 6). Provide **6–8 detailed, quantified impact bullets** for primary/recent roles (24–34 words each) and **4–6 bullets** for earlier roles — covering architecture, APIs, performance, security, scalability, observability, testing, and mentoring.
   - Projects: Include **3–5 real projects**. For each project, write a clear 1–2 line overview PLUS **2–3 quantified technical bullets** (in the "bullets" array) and technologies list.
   - Education & Certifications: Include all real degrees (do NOT repeat the degree name inside \`field\`, e.g. if \`degree\` is "Master of Computer Applications", set \`field\` to "") and all certifications.`;

  const prompt = `You are an elite executive resume writer and ATS optimization specialist.
Tailor the candidate's resume specifically for the target job below following strict industry best practices.

CRITICAL RULES:
1. **90% Original Fidelity / 10% Strategic Job Alignment**:
   - Preserve ~90% of the candidate's original resume content — keep ALL real companies, job titles, employment dates, locations, degrees, projects, certifications, and core accomplishments intact. NEVER fabricate employers, titles, degrees, or fake experience.
   - Weave in ~10% of the target job's specific ATS keywords, domain terminology, and adjacent missing skills where the candidate has real transferable experience. Reorder the Skills array so job-matching skills appear first. ${toneInstruction}
2. **Optimize Content for Impact (10-Second F-Pattern Scan)**:
   - Quantify achievements using: **Action Verb + Task/Context + Measurable Result**.
   - **Lead with the strongest bullet**: Put the most impressive, metric-backed accomplishment as the FIRST bullet under every job.
   - **Eliminate fluff & buzzwords**: Never use empty phrases like "hardworking team player" or "detail-oriented"; prove traits through concrete outcomes.
3. **Beat the ATS & Final Polish**:
   - Mirror exact JD tools, frameworks, and certifications.
   - Include **both acronyms and full terms** where applicable (e.g., "Identity and Access Management (IAM)", "Continuous Integration / Continuous Deployment (CI/CD)", "Application Programming Interface (API)").
   - Natural human voice, zero typos, active voice, consistent tense.
${params.customKeywords?.trim() ? `   - **User Focus Keywords**: Prioritize integrating these user-requested focus areas where truthful: ${params.customKeywords.trim()}\n` : ""}${lengthRules}
5. **Re-Score Comparison & Principles Audit**:
   - Original resume scored **${baselineScore}% (Grade ${baselineGrade})** for this job.
   - Estimate the realistic new ATS/selection match percentage (\`estimatedNewScore\`, integer 0-100).
   - List 4–8 \`addedKeywords\` woven into the resume and a 1-sentence \`summaryNote\`.
   - Return \`principlesApplied\`: 4–6 concrete entries explaining which best-practice principles were applied specifically to THIS resume (covering Impact & F-Pattern, ATS Optimization, Clean & Scannable, Final Polish) and how each increases selection chances.

Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "resume": {
    "name": "string",
    "email": "string",
    "phone": "string",
    "location": "string",
    "linkedin": "string",
    "github": "string",
    "website": "string",
    "summary": "Targeted 2-3 line summary with title, years, core skills, and top win",
    "skills": ["skill1", "skill2"],
    "totalYearsExperience": 0,
    "experience": [
      {
        "company": "string",
        "title": "string",
        "location": "string",
        "startDate": "string",
        "endDate": "string",
        "bullets": ["Strongest metric-backed bullet first", "Quantified bullet 2"]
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
        "description": "1-2 line overview with relevant keywords",
        "bullets": ["Technical architecture/impact bullet 1", "Measurable outcome bullet 2"],
        "technologies": ["tech1"]
      }
    ],
    "certifications": ["cert1"]
  },
  "comparison": {
    "estimatedNewScore": 0,
    "addedKeywords": ["keyword1", "keyword2"],
    "summaryNote": "1-sentence summary of how the tailored resume improves ATS & recruiter match."
  },
  "principlesApplied": [
    {
      "category": "Impact & F-Pattern | ATS Optimization | Clean & Scannable | Final Polish",
      "principle": "Short principle title",
      "appliedHow": "Specific change made in this resume",
      "impact": "How this boosts ATS/recruiter selection chances"
    }
  ]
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
  const parsed = extractJsonFromModelText<{
    resume?: ParsedResume;
    comparison?: {
      estimatedNewScore?: number;
      addedKeywords?: string[];
      summaryNote?: string;
    };
    principlesApplied?: ResumePrincipleEntry[];
  } & ParsedResume>(content);

  let resume: ParsedResume = parsed.resume ?? parsed;

  if (pageTarget === 2 && countResumeWords(resume) < 820) {
    const currentWords = countResumeWords(resume);
    const expandPrompt = `You previously tailored this resume, but it is only ${currentWords} words, which will not fill 2 full A4 pages.
Expand the JSON resume below to **950–1,180 words** so that BOTH Page 1 and Page 2 are well-filled with zero fabrication:
1. Keep 100% of companies, titles, dates, degrees, and metrics truthful to the Candidate Resume below.
2. Expand primary Work Experience roles to 7–8 rich, quantified bullets (24–34 words each) covering architecture, system design, observability, testing, security, performance, and leadership from the original resume.
3. Include 3–5 real Projects from the original resume, each with a 1-2 line \`description\` AND 2–3 \`bullets\` detailing implementation and measurable impact.
4. Include 24–30 prioritized ATS skills and a 4–5 sentence Summary (~85 words).
5. Return ONLY valid JSON matching the exact \`ParsedResume\` object schema (no wrapper, no markdown).

Current Draft JSON:
${JSON.stringify(resume)}

Original Candidate Resume:
"""
${params.resumeText.slice(0, 14000)}
"""`;
    try {
      const expandedText = await invokeGemini(expandPrompt, { temperature: 0.25 });
      const expandedParsed = extractJsonFromModelText<
        ParsedResume & { resume?: ParsedResume }
      >(expandedText);
      const candidate = expandedParsed.resume ?? expandedParsed;
      if (
        candidate &&
        Array.isArray(candidate.experience) &&
        candidate.experience.length > 0 &&
        countResumeWords(candidate) > currentWords
      ) {
        resume = candidate;
      }
    } catch {
      // Keep original tailored draft if expansion pass fails
    }
  } else if (pageTarget === 1 && countResumeWords(resume) > 420) {
    const currentWords = countResumeWords(resume);
    const shredPrompt = `You previously tailored this 1-page resume, but it is ${currentWords} words, which risks spilling onto Page 2.
Shred down the JSON resume below to **280–370 words** keeping ONLY the highest-matching, highest-impact points for ${params.job.title} at ${params.job.company}:
1. Summary: 2 crisp sentences max (~35–45 words).
2. Skills: Top 12–14 highest-matching ATS skills ONLY.
3. Experience: Top 2–3 most relevant roles, 2–3 punchiest quantified bullets per role (14–20 words each).
4. Projects: Keep at most 1 top-matching project (short 1-line description, no bullets) or empty array if 3 roles fill the page.
5. Return ONLY valid JSON matching the exact \`ParsedResume\` object schema (no wrapper, no markdown).

Current Draft JSON:
${JSON.stringify(resume)}`;
    try {
      const shreddedText = await invokeGemini(shredPrompt, { temperature: 0.2 });
      const shreddedParsed = extractJsonFromModelText<
        ParsedResume & { resume?: ParsedResume }
      >(shreddedText);
      const candidate = shreddedParsed.resume ?? shreddedParsed;
      if (
        candidate &&
        Array.isArray(candidate.experience) &&
        candidate.experience.length > 0 &&
        countResumeWords(candidate) < currentWords
      ) {
        resume = candidate;
      }
    } catch {
      // Fall back to deterministic trimming below if needed
    }

    if (countResumeWords(resume) > 430) {
      resume = {
        ...resume,
        skills: (resume.skills || []).slice(0, 14),
        experience: (resume.experience || []).slice(0, 3).map((exp) => ({
          ...exp,
          bullets: (exp.bullets || []).slice(0, 3),
        })),
        projects: (resume.projects || []).slice(0, 1).map((p) => ({
          ...p,
          bullets: undefined,
        })),
        certifications: (resume.certifications || []).slice(0, 2),
      };
    }
  }

  const rawNewScore =
    typeof parsed.comparison?.estimatedNewScore === "number"
      ? Math.round(parsed.comparison.estimatedNewScore)
      : Math.min(96, baselineScore + 12);

  const newScore = Math.max(baselineScore, Math.min(98, rawNewScore));
  const scoreDelta = Math.max(0, newScore - baselineScore);
  const relativeIncreasePercent =
    baselineScore > 0 ? Math.round((scoreDelta / baselineScore) * 100) : scoreDelta;

  const principlesApplied =
    Array.isArray(parsed.principlesApplied) &&
    parsed.principlesApplied.length > 0
      ? parsed.principlesApplied.slice(0, 6)
      : DEFAULT_PRINCIPLES;

  return {
    resume,
    comparison: {
      originalScore: baselineScore,
      originalGrade: baselineGrade,
      newScore,
      newGrade: gradeFromScore(newScore),
      scoreDelta,
      relativeIncreasePercent,
      addedKeywords: Array.isArray(parsed.comparison?.addedKeywords)
        ? parsed.comparison.addedKeywords.slice(0, 8)
        : [],
      summaryNote:
        parsed.comparison?.summaryNote ||
        "Aligned summary, bullet phrasing, and prioritized skills with the job description while preserving your core history.",
    },
    principlesApplied,
  };
}

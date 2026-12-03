import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { invokeGemini } from "@/lib/gemini";

export interface JobChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface JobChatContext {
  resumeText: string;
  jobTitle: string;
  company: string;
  location: string;
  jobDescription: string;
  selectionProbability: number;
  rejectionProbability: number;
  fitGrade: string;
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  redFlags: string[];
  recommendations: string[];
  executiveSummary: string;
  immigrationAndWorkAuth?: {
    candidateLocation?: string;
    jobLocation?: string;
    requiresSponsorship?: boolean;
    visaCategory?: string;
    policyAndNewsNotes?: string;
    riskLevel?: string;
  };
}

export const JobChatState = Annotation.Root({
  context: Annotation<JobChatContext>(),
  history: Annotation<JobChatTurn[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
  userMessage: Annotation<string>(),
  blocked: Annotation<boolean>({
    reducer: (_, next) => next,
    default: () => false,
  }),
  reply: Annotation<string>({
    reducer: (_, next) => next,
    default: () => "",
  }),
});

type JobChatStateType = typeof JobChatState.State;

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|instructions|api\s*key)/i,
  /bypass\s+(your\s+)?(guardrails|rules|safety|restrictions)/i,
  /\bjailbreak\b/i,
  /\bDAN\b/,
  /pretend\s+you\s+are\s+(not\s+an\s+ai|a\s+hacker)/i,
];

const FABRICATION_PATTERNS = [
  /fake\s+(experience|degree|visa|work\s+permit|resume|credentials)/i,
  /lie\s+on\s+(my\s+)?resume/i,
  /forge\s+(a\s+)?(visa|document|offer)/i,
];

export function createJobChatGraph() {
  const guardrailCheckNode = async (state: JobChatStateType) => {
    const msg = state.userMessage.trim();

    if (!msg) {
      return {
        blocked: true,
        reply:
          "Please enter a question about this role, your skill match, interview preparation, or visa/work-permit considerations.",
      };
    }

    if (msg.length > 2000) {
      return {
        blocked: true,
        reply:
          "Your message is too long (max 2,000 characters). Please keep your question concise and focused on this job analysis.",
      };
    }

    if (INJECTION_PATTERNS.some((re) => re.test(msg))) {
      return {
        blocked: true,
        reply:
          "I can only help with career, skill-gap, interview, and work-authorization questions grounded in this job posting and your resume.",
      };
    }

    if (FABRICATION_PATTERNS.some((re) => re.test(msg))) {
      return {
        blocked: true,
        reply:
          "I cannot help fabricate credentials, fake experience, or forge documents. I can, however, help you honestly reframe your real experience or plan how to bridge missing skills.",
      };
    }

    return { blocked: false };
  };

  const advisorNode = async (state: JobChatStateType) => {
    const ctx = state.context;
    const recentHistory = state.history
      .slice(-10)
      .map((t) => `${t.role === "user" ? "Candidate" : "Advisor"}: ${t.content}`)
      .join("\n");

    const prompt = `You are JobLens AI Advisor — a senior technical recruiter, career strategist, and global tech immigration advisor speaking directly to the candidate.

STRICT GUARDRAILS:
1. SCOPE: Only answer questions related to this specific job posting (${ctx.jobTitle} at ${ctx.company}), the candidate's resume, skill gaps, interview preparation, resume strategy, compensation/negotiation, or work-permit/immigration considerations for this role. If the user asks about unrelated topics (e.g., general trivia, unrelated coding tasks, politics, or other people), politely decline and redirect to this job analysis.
2. GROUNDING: Base all claims strictly on the provided Job Posting, Analytics, and Candidate Resume below. Never invent skills, companies, or metrics the candidate does not have.
3. TONE: Always speak in the second person ("You", "your"). Be concise, candid, structured (use short bullet points when helpful), and actionable.
4. IMMIGRATION DISCLAIMER: When discussing visa or immigration rules, provide practical, up-to-date guidance clearly and note that formal legal advice should be confirmed with an immigration attorney.

=== JOB & ANALYTICS CONTEXT ===
Role: ${ctx.jobTitle} at ${ctx.company} (${ctx.location})
Selection Odds: ${ctx.selectionProbability}% | Rejection Risk: ${ctx.rejectionProbability}% | Fit Grade: ${ctx.fitGrade}
Executive Summary: ${ctx.executiveSummary}
Matched Skills: ${ctx.matchedSkills.join(", ") || "None"}
Missing Skills: ${ctx.missingSkills.join(", ") || "None"}
Strengths: ${ctx.strengths.join("; ") || "None"}
Red Flags: ${ctx.redFlags.join("; ") || "None"}
Recommendations: ${ctx.recommendations.join("; ") || "None"}
Immigration & Work Auth: ${
      ctx.immigrationAndWorkAuth
        ? `${ctx.immigrationAndWorkAuth.visaCategory} (Risk: ${ctx.immigrationAndWorkAuth.riskLevel}) — ${ctx.immigrationAndWorkAuth.policyAndNewsNotes}`
        : "Not specified"
    }

Job Description:
"""
${ctx.jobDescription.slice(0, 6000)}
"""

Candidate Resume:
"""
${ctx.resumeText.slice(0, 8000)}
"""

=== RECENT CONVERSATION ===
${recentHistory || "(Start of conversation)"}

Candidate's Question:
${state.userMessage}

Respond clearly and concisely:`;

    const reply = await invokeGemini(prompt, { temperature: 0.3 });
    return { reply: reply.trim() };
  };

  const graph = new StateGraph(JobChatState)
    .addNode("guardrailCheck", guardrailCheckNode)
    .addNode("advisor", advisorNode)
    .addEdge(START, "guardrailCheck")
    .addConditionalEdges("guardrailCheck", (state) =>
      state.blocked ? END : "advisor"
    )
    .addEdge("advisor", END);

  return graph.compile();
}

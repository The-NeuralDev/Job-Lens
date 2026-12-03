import type { ScrapedJob } from "./job";

export interface ImmigrationAndWorkAuth {
  candidateLocation: string;
  jobLocation: string;
  requiresSponsorship: boolean;
  visaCategory: string;
  policyAndNewsNotes: string;
  riskLevel: "Low" | "Medium" | "High";
}

export interface JobAnalysisResult {
  id?: string;
  jobPostingId?: string;
  isFavorite?: boolean;
  job: ScrapedJob;
  selectionProbability: number;
  rejectionProbability: number;
  fitGrade: "A" | "B" | "C" | "D" | "F";
  matchedSkills: string[];
  missingSkills: string[];
  partialSkills: string[];
  experienceMatch: {
    requiredYears: number;
    candidateYears: number;
    assessment: string;
  };
  immigrationAndWorkAuth?: ImmigrationAndWorkAuth;
  strengths: string[];
  redFlags: string[];
  recommendations: string[];
  executiveSummary: string;
}

export interface ChatMessage {
  id: string;
  role: "agent" | "user" | "system";
  content: string;
  timestamp: string;
  stage?: "scraping" | "parsing" | "analyzing" | "complete" | "error";
}

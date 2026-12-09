export interface ResumeExperience {
  company: string;
  title: string;
  location?: string;
  startDate: string;
  endDate: string;
  bullets: string[];
}

export interface ResumeEducation {
  institution: string;
  degree: string;
  field?: string;
  graduationDate?: string;
  gpa?: string;
}

export interface ResumeProject {
  name: string;
  description: string;
  bullets?: string[];
  technologies?: string[];
  link?: string;
}

export interface ParsedResume {
  name: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  github?: string;
  website?: string;
  summary: string;
  skills: string[];
  totalYearsExperience: number;
  experience: ResumeExperience[];
  education: ResumeEducation[];
  projects?: ResumeProject[];
  certifications?: string[];
}

export type ResumeLayoutId = "classic" | "modern" | "minimal" | "executive";

export type ResumeSectionKey =
  | "summary"
  | "experience"
  | "skills"
  | "education"
  | "projects"
  | "certifications";

export type ResumePageTarget = 1 | 2;

export interface ResumeStyleConfig {
  fontFamily: "Inter" | "Georgia" | "Helvetica";
  accentColor: string;
  fontSize: "compact" | "standard" | "relaxed";
  sectionOrder: ResumeSectionKey[];
  showDividers: boolean;
  pageTarget?: ResumePageTarget;
  margins?: "narrow" | "standard" | "wide";
  lineHeight?: "tight" | "normal" | "airy";
  skillStyle?: "chips" | "inline" | "bullets";
  bulletStyle?: "dot" | "dash" | "square";
  hiddenSections?: ResumeSectionKey[];
}

export type TailoringTone = "balanced" | "technical" | "leadership" | "ats-max";

export interface ResumeComparisonReport {
  originalScore: number;
  originalGrade: string;
  newScore: number;
  newGrade: string;
  scoreDelta: number;
  relativeIncreasePercent: number;
  addedKeywords: string[];
  summaryNote: string;
}

export interface ResumePrincipleEntry {
  category: string;
  principle: string;
  appliedHow: string;
  impact: string;
}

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

export interface ResumeStyleConfig {
  fontFamily: "Inter" | "Georgia" | "Helvetica";
  accentColor: string;
  fontSize: "compact" | "standard" | "relaxed";
  sectionOrder: Array<"summary" | "experience" | "skills" | "education" | "projects">;
  showDividers: boolean;
}

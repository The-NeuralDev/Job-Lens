export interface ScrapedJob {
  id?: string;
  url?: string;
  sourceType: "url" | "text";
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
  scrapeStatus: "success" | "partial" | "fallback" | "rejected";
  scrapeError?: string;
}

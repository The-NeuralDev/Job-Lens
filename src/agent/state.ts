import { Annotation } from "@langchain/langgraph";
import type { ScrapedJob } from "@/types/job";
import type { JobAnalysisResult } from "@/types/analysis";

export const JobAgentState = Annotation.Root({
  resumeText: Annotation<string>(),
  rawInput: Annotation<string>(),
  jobEntries: Annotation<string[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
  scrapedJobs: Annotation<ScrapedJob[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
  analyses: Annotation<JobAnalysisResult[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
});

export type JobAgentStateType = typeof JobAgentState.State;

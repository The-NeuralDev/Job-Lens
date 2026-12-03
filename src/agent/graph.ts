import { END, START, StateGraph } from "@langchain/langgraph";
import { JobAgentState, type JobAgentStateType } from "./state";
import { parseJobInputs, scrapeJobEntry } from "./tools/scrape-job";
import { analyzeJobFit } from "./tools/analyze-fit";
import type { ScrapedJob } from "@/types/job";
import type { JobAnalysisResult } from "@/types/analysis";

export interface AgentProgressEvent {
  type: "status" | "scraped" | "rejected" | "analyzed" | "done" | "error";
  message: string;
  data?: unknown;
}

export function createJobAnalysisGraph(
  onProgress?: (event: AgentProgressEvent) => void
) {
  const parseInputNode = async (state: JobAgentStateType) => {
    const entries = parseJobInputs(state.rawInput);
    onProgress?.({
      type: "status",
      message: `Detected ${entries.length} job posting${entries.length === 1 ? "" : "s"} to process.`,
    });
    return { jobEntries: entries };
  };

  const scrapeJobsNode = async (state: JobAgentStateType) => {
    const scrapedJobs: ScrapedJob[] = [];
    for (let i = 0; i < state.jobEntries.length; i++) {
      const entry = state.jobEntries[i];
      onProgress?.({
        type: "status",
        message: `Scraping & structuring job ${i + 1} of ${state.jobEntries.length}...`,
      });
      const job = await scrapeJobEntry(entry);
      scrapedJobs.push(job);
      onProgress?.({
        type: job.scrapeStatus === "rejected" ? "rejected" : "scraped",
        message:
          job.scrapeStatus === "rejected"
            ? job.scrapeError || "Invalid job link rejected"
            : `Extracted "${job.title}" at ${job.company}`,
        data: job,
      });
      if (i < state.jobEntries.length - 1) {
        await new Promise((r) => setTimeout(r, 600));
      }
    }
    return { scrapedJobs };
  };

  const analyzeJobsNode = async (state: JobAgentStateType) => {
    const analyses: JobAnalysisResult[] = [];
    for (let i = 0; i < state.scrapedJobs.length; i++) {
      const job = state.scrapedJobs[i];
      if (job.scrapeStatus === "rejected") {
        continue;
      }
      onProgress?.({
        type: "status",
        message: `Analyzing resume match for "${job.title}" at ${job.company} (${i + 1}/${state.scrapedJobs.length})...`,
      });
      const result = await analyzeJobFit(state.resumeText, job);
      analyses.push(result);
      onProgress?.({
        type: "analyzed",
        message: `Completed "${job.title}" — ${result.selectionProbability}% selection fit (Grade ${result.fitGrade})`,
        data: result,
      });
    }
    return { analyses };
  };

  const graph = new StateGraph(JobAgentState)
    .addNode("parseInput", parseInputNode)
    .addNode("scrapeJobs", scrapeJobsNode)
    .addNode("analyzeJobs", analyzeJobsNode)
    .addEdge(START, "parseInput")
    .addEdge("parseInput", "scrapeJobs")
    .addEdge("scrapeJobs", "analyzeJobs")
    .addEdge("analyzeJobs", END);

  return graph.compile();
}

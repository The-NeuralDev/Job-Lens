"use client";

import { create } from "zustand";
import type { ParsedResume } from "@/types/resume";
import type { ChatMessage, JobAnalysisResult } from "@/types/analysis";

export interface ResumeRecord {
  id: string;
  fileName: string;
  rawText: string;
  parsedData: ParsedResume | null;
  createdAt: string;
}

interface AppState {
  activeResume: ResumeRecord | null;
  resumes: ResumeRecord[];
  analyses: JobAnalysisResult[];
  selectedAnalysisId: string | null;
  chatMessages: ChatMessage[];
  isAnalyzing: boolean;
  setActiveResume: (resume: ResumeRecord | null) => void;
  setResumes: (resumes: ResumeRecord[]) => void;
  setAnalyses: (analyses: JobAnalysisResult[]) => void;
  addAnalysis: (analysis: JobAnalysisResult) => void;
  setSelectedAnalysisId: (id: string | null) => void;
  addChatMessage: (msg: ChatMessage) => void;
  clearChat: () => void;
  setIsAnalyzing: (val: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeResume: null,
  resumes: [],
  analyses: [],
  selectedAnalysisId: null,
  chatMessages: [],
  isAnalyzing: false,
  setActiveResume: (activeResume) =>
    set((state) => ({
      activeResume,
      resumes:
        activeResume && !state.resumes.some((r) => r.id === activeResume.id)
          ? [activeResume, ...state.resumes]
          : state.resumes,
    })),
  setResumes: (resumes) => set({ resumes }),
  setAnalyses: (analyses) => set({ analyses }),
  addAnalysis: (analysis) =>
    set((state) => ({ analyses: [...state.analyses, analysis] })),
  setSelectedAnalysisId: (selectedAnalysisId) => set({ selectedAnalysisId }),
  addChatMessage: (msg) =>
    set((state) => ({ chatMessages: [...state.chatMessages, msg] })),
  clearChat: () => set({ chatMessages: [] }),
  setIsAnalyzing: (isAnalyzing) => set({ isAnalyzing }),
}));

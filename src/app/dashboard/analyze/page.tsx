"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  Globe2,
  Heart,
  Loader2,
  MapPin,
  MessageSquare,
  MoreVertical,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { FitScoreRing } from "@/components/analytics/fit-score-ring";
import { ApiKeyRequiredDialog } from "@/components/account/api-key-required-dialog";
import { ResumeRequiredDialog } from "@/components/resume/resume-required-dialog";
import { getGradeColor } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import type { AnalyzePreferences } from "@/app/api/account/route";
import type { JobAnalysisResult } from "@/types/analysis";
import type { ScrapedJob } from "@/types/job";

const DEFAULT_PREFS: AnalyzePreferences = {
  sortBy: "recent",
  favoritesOnly: false,
  fitGrades: [],
  visaRisk: "all",
  minScore: 0,
  searchQuery: "",
};

interface StackJobItem {
  id: string;
  label: string;
  stage: "pending" | "scraping" | "analyzing" | "done" | "rejected" | "error";
  subtitle: string;
  progress: number;
}

interface SavedExtensionJob {
  id: string;
  url: string | null;
  title: string;
  company: string;
  location: string | null;
  description: string;
  scrapedAt: string;
}

export default function AnalyzePage() {
  const router = useRouter();
  const {
    activeResume,
    setActiveResume,
    setResumes,
    analyses,
    setAnalyses,
    setSelectedAnalysisId,
    isAnalyzing,
    setIsAnalyzing,
  } = useAppStore();

  const [jobStack, setJobStack] = useState<StackJobItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [prefs, setPrefs] = useState<AnalyzePreferences>(DEFAULT_PREFS);
  const savePrefsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [rejectedWarnings, setRejectedWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [hasGoogleApiKey, setHasGoogleApiKey] = useState(true);
  const [freeAnalysesRemaining, setFreeAnalysesRemaining] = useState(2);
  const [apiKeyDialogOpen, setApiKeyDialogOpen] = useState(false);
  const [resumeChecked, setResumeChecked] = useState(Boolean(activeResume));
  const [savedJobs, setSavedJobs] = useState<SavedExtensionJob[]>([]);
  const [newlyAddedIds, setNewlyAddedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [everNewIds, setEverNewIds] = useState<Set<string>>(() => new Set());
  const [showAllSavedJobs, setShowAllSavedJobs] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const restoredScrollRef = useRef(false);

  useEffect(() => {
    fetch("/api/account")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.account) {
          setHasGoogleApiKey(Boolean(data.account.hasGoogleApiKey));
          if (typeof data.account.freeAnalysesRemaining === "number") {
            setFreeAnalysesRemaining(data.account.freeAnalysesRemaining);
          }
          if (data.account.analyzePreferences) {
            setPrefs(data.account.analyzePreferences);
          }
        }
      })
      .catch(() => null);
  }, []);

  function updatePrefs(
    updater:
      | Partial<AnalyzePreferences>
      | ((prev: AnalyzePreferences) => AnalyzePreferences)
  ) {
    setPrefs((prev) => {
      const next =
        typeof updater === "function" ? updater(prev) : { ...prev, ...updater };

      if (savePrefsTimerRef.current) {
        clearTimeout(savePrefsTimerRef.current);
      }
      savePrefsTimerRef.current = setTimeout(() => {
        fetch("/api/account", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ analyzePreferences: next }),
        }).catch(() => null);
      }, 350);

      return next;
    });
  }

  useEffect(() => {
    if (!activeResume) {
      fetch("/api/resume/upload")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.resumes?.length) {
            setResumes(data.resumes);
            setActiveResume(data.resumes[0]);
          }
        })
        .catch(() => null)
        .finally(() => setResumeChecked(true));
    } else {
      setResumeChecked(true);
    }
  }, [activeResume, setActiveResume, setResumes]);

  useEffect(() => {
    const loadJobs = () => {
      fetch("/api/jobs/analyze", { cache: "no-store" })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            throw new Error(err.error || "Failed to load job analyses");
          }
          return r.json();
        })
        .then((data) => {
          if (data?.analyses) {
            setAnalyses(data.analyses);
          }
          if (Array.isArray(data?.savedJobs)) {
            setSavedJobs(data.savedJobs);
          }
        })
        .catch((err) => {
          if (useAppStore.getState().analyses.length === 0) {
            setError(
              err instanceof Error
                ? err.message
                : "Could not load your job analyses. Please refresh."
            );
          }
        })
        .finally(() => setLoadingList(false));
    };

    loadJobs();
    window.addEventListener("focus", loadJobs);
    return () => window.removeEventListener("focus", loadJobs);
  }, [setAnalyses]);

  useEffect(() => {
    if (restoredScrollRef.current || loadingList || analyses.length === 0) {
      return;
    }
    try {
      const raw = sessionStorage.getItem("joblens:analyze:scrollState");
      if (!raw) return;
      restoredScrollRef.current = true;
      sessionStorage.removeItem("joblens:analyze:scrollState");
      const saved = JSON.parse(raw) as {
        windowY?: number;
        listTop?: number;
        expandedIds?: Record<string, boolean>;
      };
      if (saved.expandedIds && typeof saved.expandedIds === "object") {
        setExpandedIds(saved.expandedIds);
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (listScrollRef.current && typeof saved.listTop === "number") {
            listScrollRef.current.scrollTop = saved.listTop;
          }
          if (typeof saved.windowY === "number" && saved.windowY > 0) {
            window.scrollTo({ top: saved.windowY, behavior: "instant" });
          }
        });
      });
    } catch {
      // Ignore invalid scroll state
    }
  }, [loadingList, analyses.length]);

  useEffect(() => {
    function handleOutsideClick() {
      setOpenMenuId(null);
    }
    if (openMenuId) {
      window.addEventListener("click", handleOutsideClick);
      return () => window.removeEventListener("click", handleOutsideClick);
    }
  }, [openMenuId]);

  async function toggleFavorite(item: JobAnalysisResult) {
    if (!item.id) return;
    const nextVal = !item.isFavorite;

    setAnalyses(
      analyses.map((a) =>
        a.id === item.id ? { ...a, isFavorite: nextVal } : a
      )
    );

    try {
      const res = await fetch("/api/jobs/favorite", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId: item.id, isFavorite: nextVal }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setAnalyses(
        analyses.map((a) =>
          a.id === item.id ? { ...a, isFavorite: !nextVal } : a
        )
      );
    }
  }

  function toggleExpand(key: string) {
    setExpandedIds((prev) => {
      const nextOpen = !prev[key];
      if (nextOpen) {
        setNewlyAddedIds((curr) => {
          if (!curr.has(key)) return curr;
          const updated = new Set(curr);
          updated.delete(key);
          return updated;
        });
      }
      return { ...prev, [key]: nextOpen };
    });
  }

  async function handleDeleteAnalysis(analysisId: string) {
    const previous = analyses;
    setOpenMenuId(null);
    setAnalyses(analyses.filter((a) => a.id !== analysisId));

    try {
      const res = await fetch(
        `/api/jobs/analyze?id=${encodeURIComponent(analysisId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        setAnalyses(previous);
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete analysis record.");
      }
    } catch {
      setAnalyses(previous);
      setError("Failed to delete analysis record.");
    }
  }

  async function runAnalysisStream(
    payloadBody: { resumeId: string; rawInput?: string; savedJobIds?: string[] },
    initialStack: StackJobItem[],
    onDoneCallback?: (analyzedJobPostingIds: Set<string>) => void
  ) {
    setError(null);
    setRejectedWarnings([]);
    setIsAnalyzing(true);
    setJobStack(initialStack);

    try {
      const response = await fetch("/api/jobs/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadBody),
      });

      if (!response.ok || !response.body) {
        const errData = await response.json().catch(() => ({}));
        if (errData.code === "API_KEY_REQUIRED") {
          setHasGoogleApiKey(false);
          setApiKeyDialogOpen(true);
        }
        throw new Error(errData.error || "Failed to start analysis stream");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let scrapedCount = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const evtBlock of events) {
          const lines = evtBlock.split("\n");
          let eventType = "message";
          let dataLine = "";

          for (const line of lines) {
            if (line.startsWith("event: ")) {
              eventType = line.slice(7).trim();
            } else if (line.startsWith("data: ")) {
              dataLine = line.slice(6);
            }
          }

          if (!dataLine) continue;
          const payload = JSON.parse(dataLine);

          if (eventType === "status") {
            if (payload.message?.startsWith("Analyzing resume match")) {
              setJobStack((prev) => {
                const targetIdx = prev.findIndex(
                  (s) => s.stage === "analyzing"
                );
                if (targetIdx === -1) return prev;
                return prev.map((s, i) =>
                  i === targetIdx
                    ? {
                        ...s,
                        subtitle:
                          "Step 2 of 2 · Analyzing job with your resume...",
                        progress: 78,
                      }
                    : s
                );
              });
            }
          } else if (eventType === "scraped" || eventType === "rejected") {
            const idx = scrapedCount++;
            const job = payload.data as ScrapedJob;
            const isRejected = eventType === "rejected" || job.scrapeStatus === "rejected";

            setJobStack((prev) =>
              prev.map((s, i) => {
                if (i === idx) {
                  return {
                    ...s,
                    label: isRejected
                      ? s.label
                      : job.scrapeStatus === "fallback"
                        ? s.label
                        : `${job.title} · ${job.company}`,
                    stage: isRejected
                      ? "rejected"
                      : job.scrapeStatus === "fallback"
                        ? "error"
                        : "analyzing",
                    subtitle: isRejected
                      ? `Rejected · ${job.scrapeError || "Not a valid job posting"}`
                      : job.scrapeStatus === "fallback"
                        ? "Could not scrape URL"
                        : "Step 2 of 2 · Analyzing job with your resume...",
                    progress:
                      isRejected || job.scrapeStatus === "fallback" ? 100 : 65,
                  };
                }
                if (i === idx + 1 && s.stage === "pending") {
                  return {
                    ...s,
                    stage: "scraping",
                    subtitle: "Step 1 of 2 · Scraping job posting...",
                    progress: 35,
                  };
                }
                return s;
              })
            );
          } else if (eventType === "analyzed") {
            const analysis = payload.data as JobAnalysisResult;
            setJobStack((prev) => {
              const targetIdx = prev.findIndex((s) => s.stage === "analyzing");
              if (targetIdx === -1) return prev;
              return prev.map((s, i) =>
                i === targetIdx
                  ? {
                      ...s,
                      stage: "done",
                      subtitle: `Complete · ${analysis.selectionProbability}% Fit (Grade ${analysis.fitGrade})`,
                      progress: 100,
                    }
                  : s
              );
            });
          } else if (eventType === "done") {
            const newResults = (payload.analyses || []) as JobAnalysisResult[];
            const rejectedList = (payload.rejectedJobs || []) as ScrapedJob[];
            if (rejectedList.length > 0) {
              setRejectedWarnings(
                rejectedList.map(
                  (r) => `${r.url || "Pasted text"} — ${r.scrapeError || "Not a valid job posting"}`
                )
              );
            }
            if (newResults.length > 0) {
              const latest = useAppStore.getState().analyses;
              const newIds = new Set(newResults.map((r) => r.id).filter(Boolean));
              setAnalyses([
                ...newResults,
                ...latest.filter((a) => !a.id || !newIds.has(a.id)),
              ]);
              setNewlyAddedIds((prev) => {
                const next = new Set(prev);
                for (const r of newResults) {
                  if (r.id) next.add(r.id);
                }
                return next;
              });
              setEverNewIds((prev) => {
                const next = new Set(prev);
                for (const r of newResults) {
                  if (r.id) next.add(r.id);
                }
                return next;
              });
            }
            if (typeof payload.freeAnalysesRemaining === "number") {
              setFreeAnalysesRemaining(payload.freeAnalysesRemaining);
            }
            onDoneCallback?.(
              new Set(
                newResults
                  .map((r) => r.jobPostingId)
                  .filter((id): id is string => Boolean(id))
              )
            );
            setTimeout(() => setJobStack([]), rejectedList.length > 0 ? 1800 : 1200);
          } else if (eventType === "error") {
            setError(payload.message);
            setJobStack([]);
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      setError(msg);
      setJobStack([]);
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleRemoveSavedJob(id: string) {
    setSavedJobs((prev) => prev.filter((j) => j.id !== id));
    await fetch(`/api/extension/jobs?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => null);
  }

  async function handleAnalyzeSavedJobs(jobsToRun: SavedExtensionJob[]) {
    if (!activeResume || jobsToRun.length === 0) return;

    const stack: StackJobItem[] = jobsToRun.map((j, idx) => ({
      id: j.id,
      label: `${j.title}${j.company ? ` · ${j.company}` : ""}`,
      stage: idx === 0 ? "analyzing" : "pending",
      subtitle:
        idx === 0
          ? "Analyzing fit with your resume..."
          : "Waiting in queue...",
      progress: idx === 0 ? 55 : 0,
    }));

    await runAnalysisStream(
      {
        resumeId: activeResume.id,
        savedJobIds: jobsToRun.map((j) => j.id),
      },
      stack,
      (analyzedIds) => {
        setSavedJobs((prev) => prev.filter((j) => !analyzedIds.has(j.id)));
      }
    );
  }

  const hasActiveFilters =
    prefs.sortBy !== "recent" ||
    prefs.favoritesOnly ||
    prefs.fitGrades.length > 0 ||
    prefs.visaRisk !== "all" ||
    prefs.minScore > 0 ||
    prefs.searchQuery.trim().length > 0;

  const displayedAnalyses = [...analyses]
    .filter((a) => {
      if (prefs.favoritesOnly && !a.isFavorite) return false;
      if (
        prefs.fitGrades.length > 0 &&
        !prefs.fitGrades.includes(a.fitGrade)
      ) {
        return false;
      }
      if (prefs.visaRisk !== "all") {
        const risk =
          a.immigrationAndWorkAuth?.riskLevel?.toLowerCase() || "";
        if (risk !== prefs.visaRisk) return false;
      }
      if (prefs.minScore > 0 && a.selectionProbability < prefs.minScore) {
        return false;
      }
      if (prefs.searchQuery.trim()) {
        const q = prefs.searchQuery.toLowerCase();
        const haystack = [
          a.job.title,
          a.job.company,
          a.job.location,
          ...(a.matchedSkills ?? []),
          ...(a.missingSkills ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (prefs.sortBy === "score") {
        return b.selectionProbability - a.selectionProbability;
      }
      if (prefs.sortBy === "company") {
        return (a.job.company || "").localeCompare(b.job.company || "");
      }
      return 0;
    });

  const hasMobileLeftContent = jobStack.length > 0 || savedJobs.length > 0;

  function renderFilterSortControls() {
    return (
      <>
        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#86868b]" />
          <input
            type="text"
            value={prefs.searchQuery}
            onChange={(e) => updatePrefs({ searchQuery: e.target.value })}
            placeholder="Search title, company, skill..."
            className="w-full rounded-xl border border-black/10 bg-[#f5f5f7]/60 py-2 pr-3 pl-8.5 text-xs text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#7ce832] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Sort By (Bouncy Pill Toggler) */}
        <div className="space-y-1.5">
          <span className="block text-[10px] font-semibold tracking-wider text-[#6e6e73] uppercase">
            Sort By
          </span>
          <div className="grid grid-cols-3 gap-1 rounded-full bg-black/5 p-1">
            {(
              [
                { id: "recent", label: "Recent" },
                { id: "score", label: "Best Fit" },
                { id: "company", label: "Company" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updatePrefs({ sortBy: opt.id })}
                className={`cursor-pointer rounded-full px-2 py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                  prefs.sortBy === opt.id
                    ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                    : "text-[#6e6e73] hover:text-[#1d1d1f]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Fit Grade */}
        <div className="space-y-1.5">
          <span className="block text-[10px] font-semibold tracking-wider text-[#6e6e73] uppercase">
            Fit Grade
          </span>
          <div className="grid grid-cols-5 gap-1 rounded-full bg-black/5 p-1">
            <button
              type="button"
              onClick={() => updatePrefs({ fitGrades: [] })}
              className={`cursor-pointer rounded-full py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                prefs.fitGrades.length === 0
                  ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                  : "text-[#6e6e73] hover:text-[#1d1d1f]"
              }`}
            >
              All
            </button>
            {(["A", "B", "C", "D"] as const).map((grade) => {
              const active = prefs.fitGrades.includes(grade);
              return (
                <button
                  key={grade}
                  type="button"
                  onClick={() =>
                    updatePrefs((prev) => ({
                      ...prev,
                      fitGrades: active
                        ? prev.fitGrades.filter((g) => g !== grade)
                        : [...prev.fitGrades, grade],
                    }))
                  }
                  className={`cursor-pointer rounded-full py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    active
                      ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                      : "text-[#6e6e73] hover:text-[#1d1d1f]"
                  }`}
                >
                  {grade}
                </button>
              );
            })}
          </div>
        </div>

        {/* Minimum Fit Score */}
        <div className="space-y-1.5">
          <span className="block text-[10px] font-semibold tracking-wider text-[#6e6e73] uppercase">
            Minimum Fit Score
          </span>
          <div className="grid grid-cols-4 gap-1 rounded-full bg-black/5 p-1">
            {(
              [
                { val: 0, label: "Any" },
                { val: 50, label: "50%+" },
                { val: 70, label: "70%+" },
                { val: 80, label: "80%+" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => updatePrefs({ minScore: opt.val })}
                className={`cursor-pointer rounded-full py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                  prefs.minScore === opt.val
                    ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                    : "text-[#6e6e73] hover:text-[#1d1d1f]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Visa Risk */}
        <div className="space-y-1.5">
          <span className="block text-[10px] font-semibold tracking-wider text-[#6e6e73] uppercase">
            Visa Risk
          </span>
          <div className="grid grid-cols-4 gap-1 rounded-full bg-black/5 p-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "low", label: "Low" },
                { id: "medium", label: "Med" },
                { id: "high", label: "High" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updatePrefs({ visaRisk: opt.id })}
                className={`cursor-pointer rounded-full py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                  prefs.visaRisk === opt.id
                    ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                    : "text-[#6e6e73] hover:text-[#1d1d1f]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Favorites Only Switch */}
        <div className="flex items-center justify-between border-t border-black/6 pt-3">
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#1d1d1f]">
            <Heart
              className={`h-3.5 w-3.5 ${
                prefs.favoritesOnly
                  ? "fill-rose-500 text-rose-500"
                  : "text-[#6e6e73]"
              }`}
            />
            Favorites Only
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.favoritesOnly}
            aria-label="Show favorites only"
            onClick={() =>
              updatePrefs((prev) => ({
                ...prev,
                favoritesOnly: !prev.favoritesOnly,
              }))
            }
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ${
              prefs.favoritesOnly ? "bg-rose-500" : "bg-[#e5e5ea]"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                prefs.favoritesOnly ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1d1d1f] sm:text-3xl">
          Job Analytics
        </h1>
        <p className="mt-1 text-sm text-[#6e6e73]">
          Review AI fit insights, compare matched skills, and manage roles saved
          from your browser.
        </p>
      </div>

      {!hasGoogleApiKey && freeAnalysesRemaining > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3 text-xs text-emerald-900">
          <span className="flex items-center gap-2 font-medium">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
            Free Trial: {freeAnalysesRemaining} of 2 free job{" "}
            {freeAnalysesRemaining === 1 ? "analysis" : "analyses"} remaining.
          </span>
          <button
            type="button"
            onClick={() => setApiKeyDialogOpen(true)}
            className="cursor-pointer font-semibold text-emerald-800 underline hover:text-emerald-950"
          >
            Add your own API key
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {rejectedWarnings.length > 0 && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <p className="font-semibold">
                Some links were rejected because they are not valid job postings:
              </p>
              <ul className="list-disc space-y-0.5 pl-4">
                {rejectedWarnings.map((w, i) => (
                  <li key={i} className="break-all">
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRejectedWarnings([])}
            className="shrink-0 font-medium text-amber-700 underline hover:text-amber-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Split Screen: Left Scrollable Queue + Filter/Sort, Right Full-Height Past Job Searches List */}
      <div className="grid min-w-0 items-start gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Left Column — Independently Scrollable on Desktop; Compact Queue Only on Mobile */}
        <div
          className={`min-w-0 space-y-4 sm:space-y-6 lg:col-span-4 lg:-mx-8 lg:-mt-2 lg:h-[calc(100vh-160px)] lg:overflow-y-auto lg:px-8 lg:pt-2 lg:pb-8 ${
            hasMobileLeftContent ? "block" : "hidden lg:block"
          }`}
        >
          {/* Light Apple-Style Rolling Stacked Progress Deck */}
          {jobStack.length > 0 && (() => {
            const activeIdx = jobStack.findIndex(
              (j) =>
                j.stage !== "done" &&
                j.stage !== "error" &&
                j.stage !== "rejected"
            );
            const currentIdx =
              activeIdx === -1 ? jobStack.length - 1 : activeIdx;
            const remainingCount = Math.max(1, jobStack.length - currentIdx);
            const stackHeightClass =
              remainingCount === 1
                ? "h-[136px]"
                : remainingCount === 2
                  ? "h-[154px]"
                  : "h-[172px]";

            return (
              <div
                className={`animate-stack-reveal relative transition-[height] duration-300 ease-out ${stackHeightClass}`}
              >
                {jobStack.map((card, idx) => {
                  const depth = idx - currentIdx;
                  const isCompleted = depth < 0;
                  const isFront = depth === 0;
                  const isHidden = depth > 2;

                  const translateY = isCompleted
                    ? -22
                    : isHidden
                      ? 28
                      : depth * 11;
                  const scale = isCompleted
                    ? 1.02
                    : isHidden
                      ? 0.88
                      : 1 - depth * 0.04;
                  const opacity =
                    isCompleted || isHidden
                      ? 0
                      : isFront
                        ? 1
                        : depth === 1
                          ? 0.85
                          : 0.6;
                  const zIndex = isCompleted ? 30 : 20 - Math.max(0, depth);
                  const isRejectedCard = card.stage === "rejected";

                  return (
                    <div
                      key={card.id}
                      style={{
                        transform: `translateY(${translateY}px) scale(${scale})`,
                        opacity,
                        zIndex,
                        transition:
                          "transform 550ms cubic-bezier(0.22, 1, 0.36, 1), opacity 450ms ease",
                      }}
                      className={`absolute inset-x-0 top-0 rounded-3xl border p-5 shadow-[0_12px_32px_rgba(0,0,0,0.08)] ${
                        isRejectedCard
                          ? "border-amber-200 bg-amber-50 text-amber-950"
                          : "border-black/8 bg-white text-[#1d1d1f]"
                      } ${isFront ? "pointer-events-auto" : "pointer-events-none"}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                              isRejectedCard ? "bg-amber-100" : "bg-[#f5f5f7]"
                            }`}
                          >
                            {card.stage === "done" ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                            ) : isRejectedCard ? (
                              <AlertTriangle className="h-5 w-5 text-amber-600" />
                            ) : card.stage === "error" ? (
                              <XCircle className="h-5 w-5 text-rose-600" />
                            ) : (
                              <Loader2 className="h-5 w-5 animate-spin text-[#4ca812]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              {card.label}
                            </p>
                            <p
                              className={`mt-0.5 truncate text-xs ${
                                isRejectedCard
                                  ? "text-amber-800"
                                  : "text-[#6e6e73]"
                              }`}
                            >
                              {card.subtitle}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            isRejectedCard
                              ? "bg-amber-100 text-amber-800"
                              : "bg-[#f5f5f7] text-[#6e6e73]"
                          }`}
                        >
                          {idx + 1} / {jobStack.length}
                        </span>
                      </div>

                      <div className="mt-4">
                        <div
                          className={`h-1.5 w-full overflow-hidden rounded-full ${
                            isRejectedCard ? "bg-amber-200/70" : "bg-[#f5f5f7]"
                          }`}
                        >
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              card.stage === "done"
                                ? "bg-emerald-500"
                                : isRejectedCard
                                  ? "bg-amber-500"
                                  : card.stage === "error"
                                    ? "bg-rose-500"
                                    : "bg-[#8bf442]"
                            }`}
                            style={{ width: `${card.progress}%` }}
                          />
                        </div>
                        <div
                          className={`mt-1.5 flex justify-between text-[10px] font-medium ${
                            isRejectedCard ? "text-amber-700" : "text-[#86868b]"
                          }`}
                        >
                          <span>
                            {card.stage === "scraping"
                              ? "Scraping web page"
                              : card.stage === "analyzing"
                                ? "Analyzing with resume"
                                : card.stage === "done"
                                  ? "Completed"
                                  : isRejectedCard
                                    ? "Rejected · Not a job posting"
                                    : "Queued"}
                          </span>
                          <span>{card.progress}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {jobStack.length === 0 && savedJobs.length > 0 && (
            <div className="animate-stack-reveal rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#1d1d1f]">
                    Added via Extension
                  </h2>
                  <p className="text-[11px] text-[#6e6e73]">
                    {savedJobs.length} saved{" "}
                    {savedJobs.length === 1 ? "job" : "jobs"} ready to analyze
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isAnalyzing || !activeResume}
                  onClick={() => handleAnalyzeSavedJobs(savedJobs)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#7ce832] bg-[#8bf442] px-3.5 py-1.5 text-xs font-semibold text-[#111827] shadow-2xs transition hover:bg-[#7ee934] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Start Analysis
                </button>
              </div>

              <div className="space-y-2">
                {(showAllSavedJobs ? savedJobs : savedJobs.slice(0, 4)).map(
                  (job) => (
                    <div
                      key={job.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-black/6 bg-[#f5f5f7]/60 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#1d1d1f]">
                          {job.title}
                        </p>
                        <p className="truncate text-[11px] text-[#6e6e73]">
                          {job.company}
                          {job.location ? ` · ${job.location}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => handleRemoveSavedJob(job.id)}
                        aria-label="Remove saved job"
                        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6e6e73] transition hover:bg-rose-100 hover:text-rose-600 disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                )}
              </div>

              {savedJobs.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllSavedJobs((prev) => !prev)}
                  className="mt-2.5 w-full cursor-pointer rounded-xl bg-black/4 py-2 text-center text-[11px] font-semibold text-[#6e6e73] transition hover:bg-black/8 hover:text-[#1d1d1f]"
                >
                  {showAllSavedJobs
                    ? "Show less"
                    : `List ${savedJobs.length - 4} more`}
                </button>
              )}
            </div>
          )}

          {/* Filter & Sort Card (Desktop Only — Mobile uses Popup Dialog) */}
          <div className="hidden flex-col gap-4 rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] lg:flex">
            <div className="flex h-7 items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#4ca812]" />
                <span className="text-sm font-semibold text-[#1d1d1f]">
                  Filter &amp; Sort
                </span>
              </div>
              <button
                type="button"
                disabled={!hasActiveFilters}
                aria-hidden={!hasActiveFilters}
                onClick={() => updatePrefs(DEFAULT_PREFS)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-medium text-[#6e6e73] transition-all duration-200 hover:bg-black/10 hover:text-[#1d1d1f] ${
                  hasActiveFilters
                    ? "scale-100 opacity-100"
                    : "pointer-events-none scale-95 opacity-0"
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            {renderFilterSortControls()}
          </div>
        </div>

        {/* Right Panel — Single Native Scroll on Mobile; Full-Height Split Pane on Desktop */}
        <div className="mb-6 flex h-auto min-w-0 flex-col rounded-3xl border border-black/5 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)] lg:col-span-8 lg:mb-0 lg:h-[calc(100vh-168px)] lg:min-h-[540px] lg:rounded-t-3xl lg:rounded-b-none lg:border-b-0">
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-black/5 px-4 py-3.5 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1d1d1f]">
                Past Job Searches
              </p>
              <p className="text-xs text-[#6e6e73]">
                {hasActiveFilters
                  ? `${displayedAnalyses.length} of ${analyses.length} analyzed roles`
                  : `${displayedAnalyses.length} analyzed role${displayedAnalyses.length === 1 ? "" : "s"}`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-[#f5f5f7] px-3.5 py-2 text-xs font-semibold text-[#1d1d1f] transition hover:bg-black/8 lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#4ca812]" />
              <span>Filter</span>
              {hasActiveFilters && (
                <span className="h-2 w-2 rounded-full bg-[#4ca812]" />
              )}
            </button>
          </div>

          <div
            ref={listScrollRef}
            className="divide-y divide-black/5 lg:flex-1 lg:overflow-y-auto"
          >
            {loadingList ? (
              <div className="flex h-full items-center justify-center text-sm text-[#6e6e73]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading past job searches...
              </div>
            ) : displayedAnalyses.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center text-[#6e6e73]">
                <Briefcase className="mb-3 h-8 w-8 text-[#86868b]" />
                <p className="text-sm font-medium text-[#1d1d1f]">
                  {prefs.favoritesOnly
                    ? "No favorited jobs yet"
                    : hasActiveFilters
                      ? "No jobs match your filters"
                      : "No past job searches yet"}
                </p>
                <p className="mt-1 max-w-sm text-xs">
                  {prefs.favoritesOnly
                    ? "Click the heart icon on any analyzed job to save it to your favorites."
                    : hasActiveFilters
                      ? "Try adjusting or resetting your filters on the left."
                      : "Add jobs with the JobLens browser extension and click Analyze — your analyzed roles will appear here."}
                </p>
              </div>
            ) : (
              displayedAnalyses.map((item, idx) => {
                const rowKey = item.id ?? String(idx);
                const isExpanded = !!expandedIds[rowKey];
                const isMenuOpen = openMenuId === rowKey;
                const filterKey = `${prefs.sortBy}-${prefs.favoritesOnly}-${prefs.fitGrades.join(",")}-${prefs.visaRisk}-${prefs.minScore}-${prefs.searchQuery}`;

                return (
                  <div
                    key={`${rowKey}-${filterKey}`}
                    style={{ animationDelay: `${Math.min(idx * 24, 180)}ms` }}
                    className={`animate-list-reveal relative transition hover:bg-[#f5f5f7]/40 ${
                      isMenuOpen ? "z-30" : "z-0"
                    }`}
                  >
                    <div
                      onClick={() => toggleExpand(rowKey)}
                      className="flex min-w-0 cursor-pointer items-start justify-between gap-2.5 px-4 py-4 sm:gap-3 sm:px-5 sm:py-4.5"
                    >
                      {/* Extreme Left: Expand Button + 3-Line Job Summary */}
                      <div className="flex min-w-0 flex-1 items-start gap-2 sm:gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpand(rowKey);
                          }}
                          title={isExpanded ? "Collapse details" : "Expand details"}
                          aria-label="Toggle detailed analysis"
                          className="mt-0.5 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6e6e73] transition hover:bg-black/5 hover:text-[#1d1d1f]"
                        >
                          <ChevronRight
                            className={`h-4 w-4 transition-transform duration-200 ${
                              isExpanded ? "rotate-90 text-[#1d1d1f]" : ""
                            }`}
                          />
                        </button>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <h3 className="flex items-center text-sm font-semibold text-[#1d1d1f]">
                            {item.id && everNewIds.has(item.id) && (
                              <span
                                title="Newly added"
                                className={`relative flex shrink-0 items-center justify-center transition-all duration-350 ease-out ${
                                  newlyAddedIds.has(item.id)
                                    ? "mr-2 h-3 w-3 scale-100 opacity-100"
                                    : "mr-0 h-3 w-0 overflow-hidden scale-0 opacity-0"
                                }`}
                              >
                                <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(34,197,94,0.85)]" />
                              </span>
                            )}
                            <span className="truncate">{item.job.title}</span>
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6e6e73]">
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="h-3 w-3" />
                              {item.job.company}
                            </span>
                            {item.job.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {item.job.location}
                              </span>
                            )}
                            {item.immigrationAndWorkAuth && (
                              <span className="inline-flex items-center gap-1">
                                <Globe2 className="h-3 w-3 text-[#0071e3]" />
                                {item.immigrationAndWorkAuth.riskLevel} Visa Risk
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getGradeColor(
                                item.fitGrade
                              )}`}
                            >
                              Grade {item.fitGrade}
                            </span>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              {item.selectionProbability}% Fit
                            </span>
                            {item.job.url && (
                              <a
                                href={item.job.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-[#f5f5f7] px-2.5 py-0.5 text-[11px] font-medium text-[#0071e3] transition hover:bg-blue-50"
                              >
                                Posting <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right Actions: Favorite + Chat Icon + 3-Dot More Menu */}
                      <div
                        className="relative flex shrink-0 items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={!item.id}
                          onClick={() => toggleFavorite(item)}
                          title={
                            item.isFavorite
                              ? "Remove from favorites"
                              : "Add to favorites"
                          }
                          aria-label="Favorite job"
                          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition disabled:opacity-40 ${
                            item.isFavorite
                              ? "bg-rose-50 text-rose-500 hover:bg-rose-100"
                              : "text-[#6e6e73] hover:bg-black/5 hover:text-rose-500"
                          }`}
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              item.isFavorite ? "fill-rose-500" : ""
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          disabled={
                            !item.id || item.job.scrapeStatus === "fallback"
                          }
                          onClick={() => {
                            if (item.id) {
                              try {
                                sessionStorage.setItem(
                                  "joblens:analyze:scrollState",
                                  JSON.stringify({
                                    windowY: window.scrollY,
                                    listTop:
                                      listScrollRef.current?.scrollTop ?? 0,
                                    expandedIds,
                                  })
                                );
                              } catch {
                                // Ignore storage errors
                              }
                              setSelectedAnalysisId(item.id);
                              router.push(
                                `/dashboard/job-chat?analysisId=${item.id}`
                              );
                            }
                          }}
                          title="Open AI Chat"
                          aria-label="Open AI Chat"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#4ca812] transition hover:bg-[#8bf442]/20 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <MessageSquare className="h-4 w-4" />
                        </button>

                        <div
                          className="relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuId(isMenuOpen ? null : rowKey)
                            }
                            title="More options"
                            aria-label="More options"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#6e6e73] transition hover:bg-black/5 hover:text-[#1d1d1f]"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute top-full right-0 z-50 mt-1 w-max min-w-[200px] rounded-2xl border border-black/10 bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
                              <button
                                type="button"
                                disabled={
                                  !item.id ||
                                  item.job.scrapeStatus === "fallback"
                                }
                                onClick={() => {
                                  setOpenMenuId(null);
                                  if (item.id) {
                                    try {
                                      sessionStorage.setItem(
                                        "joblens:analyze:scrollState",
                                        JSON.stringify({
                                          windowY: window.scrollY,
                                          listTop:
                                            listScrollRef.current?.scrollTop ??
                                            0,
                                          expandedIds,
                                        })
                                      );
                                    } catch {
                                      // Ignore storage errors
                                    }
                                    setSelectedAnalysisId(item.id);
                                    router.push(
                                      `/dashboard/resume-builder?analysisId=${item.id}`
                                    );
                                  }
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-[#1d1d1f] transition hover:bg-[#f5f5f7] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-[#0071e3]" />
                                Create Tailored Resume
                              </button>

                              <div className="my-1 border-t border-black/6" />

                              <button
                                type="button"
                                disabled={!item.id}
                                onClick={() => {
                                  if (item.id) {
                                    handleDeleteAnalysis(item.id);
                                  }
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                Delete Analysis
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Smoothly Animated Expanded Detailed Analysis */}
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                        isExpanded
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="space-y-4 border-t border-black/5 bg-[#f5f5f7]/50 px-6 py-4 text-xs text-[#424245]">
                        <div className="grid items-start gap-4 sm:grid-cols-12">
                          <div className="flex h-[104px] items-center justify-around rounded-2xl border border-black/5 bg-white px-3 sm:col-span-4">
                            <FitScoreRing
                              percentage={item.selectionProbability}
                              label="Selection"
                              variant="selection"
                              size={52}
                            />
                            <div className="h-9 w-px bg-black/10" />
                            <FitScoreRing
                              percentage={item.rejectionProbability}
                              label="Rejection"
                              variant="rejection"
                              size={52}
                            />
                          </div>

                          <p className="text-xs leading-relaxed text-[#1d1d1f] sm:col-span-8">
                            {item.executiveSummary}
                          </p>
                        </div>

                        {item.immigrationAndWorkAuth && (
                          <div className="rounded-xl border border-black/5 bg-white p-3.5">
                            <p className="flex items-center gap-1.5 font-semibold text-[#1d1d1f]">
                              <Globe2 className="h-3.5 w-3.5 text-[#0071e3]" />
                              {item.immigrationAndWorkAuth.visaCategory} (
                              {item.immigrationAndWorkAuth.riskLevel} Risk)
                            </p>
                            <p className="mt-1 leading-relaxed text-[#424245]">
                              {item.immigrationAndWorkAuth.policyAndNewsNotes}
                            </p>
                          </div>
                        )}

                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          {item.matchedSkills?.length > 0 && (
                            <div>
                              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold tracking-wide text-emerald-700 uppercase">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Matched Skills
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {item.matchedSkills.map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {item.missingSkills?.length > 0 && (
                            <div>
                              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold tracking-wide text-rose-700 uppercase">
                                <XCircle className="h-3.5 w-3.5" />
                                Missing Skills
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {item.missingSkills.map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          {item.redFlags?.length > 0 && (
                            <div>
                              <p className="mb-1 flex items-center gap-1 font-semibold text-amber-700">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Risks / Red Flags
                              </p>
                              <ul className="list-disc space-y-1 pl-4">
                                {item.redFlags.map((r, i) => (
                                  <li key={i}>{r}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {item.recommendations?.length > 0 && (
                            <div>
                              <p className="mb-1 flex items-center gap-1 font-semibold text-[#0071e3]">
                                <Sparkles className="h-3.5 w-3.5" />
                                Recommendations
                              </p>
                              <ul className="list-disc space-y-1 pl-4">
                                {item.recommendations.map((rec, i) => (
                                  <li key={i}>{rec}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {mobileFilterOpen && (
        <div
          className="animate-sheet-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 lg:hidden"
          onClick={() => setMobileFilterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filter and Sort"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up flex max-h-[88dvh] w-full max-w-full min-w-0 flex-col gap-4 overflow-y-auto rounded-t-3xl rounded-b-none border border-black/8 bg-white px-5 pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_24px_80px_rgba(0,0,0,0.18)]"
          >
            {/* iOS Sheet Grabber */}
            <div className="flex justify-center">
              <span className="h-1 w-10 rounded-full bg-black/15" />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#4ca812]" />
                <span className="text-sm font-semibold text-[#1d1d1f]">
                  Filter &amp; Sort
                </span>
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => updatePrefs(DEFAULT_PREFS)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-medium text-[#6e6e73] transition hover:bg-black/10 hover:text-[#1d1d1f]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filter dialog"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/5 text-[#6e6e73] transition hover:bg-black/10 hover:text-[#1d1d1f]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {renderFilterSortControls()}

            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className="mt-1 w-full cursor-pointer rounded-full border border-[#7ce832] bg-[#8bf442] py-3 text-xs font-semibold text-[#111827] shadow-2xs transition hover:bg-[#7ee934]"
            >
              Show {displayedAnalyses.length} Result
              {displayedAnalyses.length === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      )}

      <ResumeRequiredDialog
        open={
          resumeChecked &&
          !activeResume &&
          !(apiKeyDialogOpen || (!hasGoogleApiKey && freeAnalysesRemaining <= 0))
        }
        onSuccess={(resume) => setActiveResume(resume)}
      />

      <ApiKeyRequiredDialog
        open={apiKeyDialogOpen || (!hasGoogleApiKey && freeAnalysesRemaining <= 0)}
        onSuccess={() => {
          setHasGoogleApiKey(true);
          setApiKeyDialogOpen(false);
        }}
      />
    </div>
  );
}

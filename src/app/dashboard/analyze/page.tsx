"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpDown,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  Globe2,
  Heart,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
  MoreVertical,
  Play,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { FitScoreRing } from "@/components/analytics/fit-score-ring";
import { ApiKeyRequiredDialog } from "@/components/account/api-key-required-dialog";
import { ResumeRequiredDialog } from "@/components/resume/resume-required-dialog";
import { getGradeColor } from "@/lib/utils";
import { validateJobUrl } from "@/lib/url-validator";
import { useAppStore } from "@/stores/app-store";
import type { JobAnalysisResult } from "@/types/analysis";
import type { ScrapedJob } from "@/types/job";

interface JobQueueItem {
  id: string;
  value: string;
  isUrl: boolean;
}

interface StackJobItem {
  id: string;
  label: string;
  stage: "pending" | "scraping" | "analyzing" | "done" | "rejected" | "error";
  subtitle: string;
  progress: number;
}

const URL_REGEX = /^https?:\/\/\S+$/i;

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

  const [inputValue, setInputValue] = useState("");
  const [jobQueue, setJobQueue] = useState<JobQueueItem[]>([]);
  const [jobStack, setJobStack] = useState<StackJobItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [sortBy, setSortBy] = useState<"recent" | "score">("recent");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [rejectedWarnings, setRejectedWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [hasGoogleApiKey, setHasGoogleApiKey] = useState(true);
  const [freeAnalysesRemaining, setFreeAnalysesRemaining] = useState(2);
  const [apiKeyDialogOpen, setApiKeyDialogOpen] = useState(false);
  const [resumeChecked, setResumeChecked] = useState(Boolean(activeResume));

  useEffect(() => {
    fetch("/api/account")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.account) {
          setHasGoogleApiKey(Boolean(data.account.hasGoogleApiKey));
          if (typeof data.account.freeAnalysesRemaining === "number") {
            setFreeAnalysesRemaining(data.account.freeAnalysesRemaining);
          }
        }
      })
      .catch(() => null);
  }, []);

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
    fetch("/api/jobs/analyze")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.analyses) {
          setAnalyses(data.analyses);
        }
      })
      .finally(() => setLoadingList(false));
  }, [setAnalyses]);

  useEffect(() => {
    function handleOutsideClick() {
      setOpenMenuId(null);
    }
    if (openMenuId) {
      window.addEventListener("click", handleOutsideClick);
      return () => window.removeEventListener("click", handleOutsideClick);
    }
  }, [openMenuId]);

  function addEntriesToQueue(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length > 0 && lines.every((l) => URL_REGEX.test(l))) {
      const validUrls: string[] = [];
      const invalidReasons: string[] = [];

      for (const url of lines) {
        const check = validateJobUrl(url);
        if (check.valid) {
          validUrls.push(url);
        } else {
          invalidReasons.push(`${url} — ${check.reason}`);
        }
      }

      if (invalidReasons.length > 0) {
        setRejectedWarnings((prev) => [...invalidReasons, ...prev].slice(0, 5));
      }

      if (validUrls.length > 0) {
        setJobQueue((prev) => {
          const existing = new Set(prev.map((p) => p.value));
          const additions = validUrls
            .filter((url) => !existing.has(url))
            .map((url) => ({
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              value: url,
              isUrl: true,
            }));
          return [...prev, ...additions];
        });
      }
      setInputValue("");
      return;
    }

    setJobQueue((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        value: trimmed,
        isUrl: URL_REGEX.test(trimmed),
      },
    ]);
    setInputValue("");
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = e.clipboardData.getData("text");
    const lines = pasted
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length > 0 && lines.every((l) => URL_REGEX.test(l))) {
      e.preventDefault();
      addEntriesToQueue(pasted);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && URL_REGEX.test(inputValue.trim())) {
      e.preventDefault();
      addEntriesToQueue(inputValue);
    }
  }

  function removeJobTag(id: string) {
    setJobQueue((prev) => prev.filter((item) => item.id !== id));
  }

  function formatTagLabel(item: JobQueueItem): string {
    if (!item.isUrl) {
      return item.value.slice(0, 48) + (item.value.length > 48 ? "..." : "");
    }
    try {
      const u = new URL(item.value);
      const idMatch = u.pathname.match(/(\d{7,12})/);
      if (u.hostname.includes("linkedin.com") && idMatch) {
        return `LinkedIn Job #${idMatch[1]}`;
      }
      return `${u.hostname}${u.pathname.slice(0, 28)}`;
    } catch {
      return item.value.slice(0, 40);
    }
  }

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
    setExpandedIds((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleAnalyze() {
    if (!activeResume) {
      setError("Please upload your resume first.");
      return;
    }

    let finalQueue = [...jobQueue];
    if (inputValue.trim()) {
      const trimmed = inputValue.trim();
      const lines = trimmed
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.every((l) => URL_REGEX.test(l))) {
        const existing = new Set(finalQueue.map((p) => p.value));
        const additions = lines
          .filter((url) => !existing.has(url))
          .map((url) => ({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            value: url,
            isUrl: true,
          }));
        finalQueue = [...finalQueue, ...additions];
      } else {
        finalQueue.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          value: trimmed,
          isUrl: false,
        });
      }
      setJobQueue(finalQueue);
      setInputValue("");
    }

    if (finalQueue.length === 0) {
      setError("Add at least one LinkedIn job URL or job description.");
      return;
    }

    setError(null);
    setRejectedWarnings([]);
    setIsAnalyzing(true);
    setJobStack(
      finalQueue.map((item, idx) => ({
        id: item.id,
        label: formatTagLabel(item),
        stage: idx === 0 ? "scraping" : "pending",
        subtitle:
          idx === 0
            ? "Step 1 of 2 · Scraping job posting..."
            : "Waiting in queue...",
        progress: idx === 0 ? 35 : 0,
      }))
    );

    const rawInput = finalQueue.map((item) => item.value).join("\n---\n");

    try {
      const response = await fetch("/api/jobs/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeId: activeResume.id,
          rawInput,
        }),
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
              setAnalyses([...newResults, ...analyses]);
            }
            if (typeof payload.freeAnalysesRemaining === "number") {
              setFreeAnalysesRemaining(payload.freeAnalysesRemaining);
            }
            setJobQueue([]);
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

  const displayedAnalyses = [...analyses]
    .filter((a) => (favoritesOnly ? a.isFavorite : true))
    .sort((a, b) => {
      if (sortBy === "score") {
        return b.selectionProbability - a.selectionProbability;
      }
      return 0;
    });

  function cycleSort() {
    setSortBy((prev) => (prev === "recent" ? "score" : "recent"));
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#1d1d1f]">
          Job Analytics
        </h1>
        <p className="mt-1 text-sm text-[#6e6e73]">
          Add job posting URLs as tags on the left and explore your analyzed
          roles on the right.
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

      {/* Split Screen: Left Tag Input, Right Full-Height Past Job Searches List */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Column — Compact Input + Stacked Progress Cards */}
        <div className="space-y-6 lg:col-span-4">
          <div className="flex flex-col rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1d1d1f]">
                LinkedIn Job Postings
              </span>
              <span className="text-xs font-medium text-[#6e6e73]">
                {jobQueue.length} queued
              </span>
            </div>

            {jobQueue.length > 0 && (
              <div className="mb-3 flex max-h-44 flex-wrap gap-2 overflow-y-auto rounded-2xl border border-black/5 bg-[#f5f5f7]/70 p-3">
                {jobQueue.map((item) => (
                  <span
                    key={item.id}
                    title={item.value}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white py-1 pr-2 pl-3 text-xs font-medium text-[#1d1d1f] shadow-2xs"
                  >
                    <Link2 className="h-3 w-3 shrink-0 text-[#4ca812]" />
                    <span className="truncate">{formatTagLabel(item)}</span>
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => removeJobTag(item.id)}
                      aria-label="Remove job"
                      className="ml-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[#6e6e73] transition hover:bg-rose-100 hover:text-rose-600 disabled:opacity-40"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <textarea
              rows={4}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onPaste={handlePaste}
              onKeyDown={handleKeyDown}
              disabled={isAnalyzing}
              placeholder="Paste LinkedIn job URL(s) here — they automatically convert into removable tags."
              className="h-28 resize-none rounded-2xl border border-[#d2d2d7] bg-[#f5f5f7]/50 p-4 text-xs leading-relaxed text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#7ce832] focus:bg-white focus:outline-none disabled:opacity-60"
            />

            <button
              type="button"
              disabled={
                isAnalyzing ||
                !activeResume ||
                (jobQueue.length === 0 && !inputValue.trim())
              }
              onClick={handleAnalyze}
              className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#7ce832] bg-[#8bf442] px-5 py-3 text-sm font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.35)] transition hover:bg-[#7ee934] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start Analysis
                </>
              )}
            </button>
          </div>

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

            return (
              <div className="relative h-[156px]">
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
        </div>

        {/* Right Panel — Past Job Searches Fitting Till Extreme Bottom of Screen */}
        <div className="flex h-[calc(100vh-168px)] min-h-[540px] flex-col rounded-t-3xl rounded-b-none border border-b-0 border-black/5 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)] lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-black/5 px-6 py-4">
            <div>
              <p className="text-sm font-semibold text-[#1d1d1f]">
                Past Job Searches
              </p>
              <p className="text-xs text-[#6e6e73]">
                {displayedAnalyses.length} analyzed role
                {displayedAnalyses.length === 1 ? "" : "s"}
              </p>
            </div>

            {analyses.length > 0 && (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={favoritesOnly}
                  aria-label="Show favorites only"
                  title={
                    favoritesOnly
                      ? "Showing favorites only"
                      : "Show favorites only"
                  }
                  onClick={() => setFavoritesOnly((prev) => !prev)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ${
                    favoritesOnly ? "bg-rose-500" : "bg-[#e5e5ea]"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-xs transition-transform duration-200 ${
                      favoritesOnly ? "translate-x-5" : "translate-x-0"
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        favoritesOnly
                          ? "fill-rose-500 text-rose-500"
                          : "text-[#86868b]"
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={cycleSort}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1d1d1f] transition hover:bg-black/5"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  {sortBy === "score" ? "Highest Fit" : "Most Recent"}
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 divide-y divide-black/5 overflow-y-auto">
            {loadingList ? (
              <div className="flex h-full items-center justify-center text-sm text-[#6e6e73]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading past job searches...
              </div>
            ) : displayedAnalyses.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center text-[#6e6e73]">
                <Briefcase className="mb-3 h-8 w-8 text-[#86868b]" />
                <p className="text-sm font-medium text-[#1d1d1f]">
                  {favoritesOnly
                    ? "No favorited jobs yet"
                    : "No past job searches yet"}
                </p>
                <p className="mt-1 max-w-sm text-xs">
                  {favoritesOnly
                    ? "Click the heart icon on any analyzed job to save it to your favorites."
                    : "Paste LinkedIn job URLs on the left and click \"Start Analysis\" — your analyzed roles will appear here."}
                </p>
              </div>
            ) : (
              displayedAnalyses.map((item, idx) => {
                const rowKey = item.id ?? String(idx);
                const isExpanded = !!expandedIds[rowKey];
                const isMenuOpen = openMenuId === rowKey;

                return (
                  <div key={rowKey} className="transition hover:bg-[#f5f5f7]/40">
                    <div className="flex items-start justify-between gap-3 px-4 py-4.5 sm:px-5">
                      {/* Extreme Left: Expand Button + 3-Line Job Summary */}
                      <div className="flex min-w-0 items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleExpand(rowKey)}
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

                        <div className="min-w-0 space-y-1.5">
                          <h3 className="truncate text-sm font-semibold text-[#1d1d1f]">
                            {item.job.title}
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
                                className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-[#f5f5f7] px-2.5 py-0.5 text-[11px] font-medium text-[#0071e3] transition hover:bg-blue-50"
                              >
                                Posting <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right Actions: Favorite + Chat Icon + 3-Dot More Menu */}
                      <div className="relative flex shrink-0 items-center gap-1">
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
                            <div className="absolute top-full right-0 z-30 mt-1 w-48 rounded-2xl border border-black/10 bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
                              <button
                                type="button"
                                disabled={
                                  !item.id ||
                                  item.job.scrapeStatus === "fallback"
                                }
                                onClick={() => {
                                  setOpenMenuId(null);
                                  if (item.id) {
                                    setSelectedAnalysisId(item.id);
                                    router.push(
                                      `/dashboard/resume-builder?analysisId=${item.id}`
                                    );
                                  }
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#1d1d1f] transition hover:bg-[#f5f5f7] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <FileCheck2 className="h-3.5 w-3.5 text-[#0071e3]" />
                                Create Tailored Resume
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

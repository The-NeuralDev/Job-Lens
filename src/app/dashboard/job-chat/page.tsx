"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Globe2,
  Loader2,
  MapPin,
  MessageSquare,
  PanelLeft,
  Plus,
  Send,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { FitScoreRing } from "@/components/analytics/fit-score-ring";
import { FormattedMarkdown } from "@/components/chat/formatted-markdown";
import { getGradeColor } from "@/lib/utils";
import type { JobAnalysisResult } from "@/types/analysis";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocked?: boolean;
}

interface ChatThreadSummary {
  id: string;
  title: string;
  updatedAt: string;
}

const STARTER_PROMPTS = [
  "How can I bridge the missing skills for this role?",
  "What are my visa & work permit options here?",
  "Give me 5 likely technical interview questions for this JD",
  "Should I apply now or upskill first?",
];

function JobChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const analysisId = searchParams.get("analysisId");

  const [analysis, setAnalysis] = useState<JobAnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"chat" | "insights">("chat");
  const [historyOpen, setHistoryOpen] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!analysisId) {
      setLoading(false);
      return;
    }

    fetch(`/api/jobs/chat?analysisId=${encodeURIComponent(analysisId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.analysis) {
          setAnalysis(data.analysis);
        }
        if (Array.isArray(data?.threads)) {
          setThreads(data.threads);
        }
        setActiveThreadId(data?.activeThreadId ?? null);
        if (Array.isArray(data?.messages)) {
          setMessages(data.messages);
        }
      })
      .finally(() => setLoading(false));
  }, [analysisId]);

  async function selectThread(threadId: string) {
    if (!analysisId || threadId === activeThreadId) return;
    setError(null);
    setActiveThreadId(threadId);
    try {
      const res = await fetch(
        `/api/jobs/chat?analysisId=${encodeURIComponent(
          analysisId
        )}&threadId=${encodeURIComponent(threadId)}`
      );
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data?.messages) ? data.messages : []);
      }
    } catch {
      setError("Failed to load chat thread");
    }
  }

  function startNewChat() {
    setActiveThreadId(null);
    setMessages([]);
    setError(null);
  }

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || !analysisId || sending) return;

    setError(null);
    const userTurn: ChatTurn = {
      id: `${Date.now()}-u`,
      role: "user",
      content: trimmed,
    };

    const nextMessages = [...messages, userTurn];
    setMessages(nextMessages);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/jobs/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysisId,
          threadId: activeThreadId,
          message: trimmed,
          history: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to get response");
      }

      if (data.threadId) {
        setActiveThreadId(data.threadId);
        setThreads((prev) => {
          const existing = prev.find((t) => t.id === data.threadId);
          const updatedItem: ChatThreadSummary = {
            id: data.threadId,
            title: data.threadTitle || existing?.title || "Chat",
            updatedAt: new Date().toISOString(),
          };
          return [updatedItem, ...prev.filter((t) => t.id !== data.threadId)];
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: "assistant",
          content: data.reply,
          blocked: data.blocked,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat failed");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-[#6e6e73]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading job context...
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-black/5 bg-white py-20 text-center">
        <p className="text-lg font-semibold text-[#1d1d1f]">
          Job analysis not found
        </p>
        <Link
          href="/dashboard/analyze?restoreScroll=1"
          className="mt-4 rounded-full border border-[#7ce832] bg-[#8bf442] px-5 py-2.5 text-sm font-semibold text-[#111827]"
        >
          Back to Job Searches
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 lg:flex lg:h-[calc(100vh-112px)] lg:flex-col lg:space-y-4 lg:overflow-hidden">
      {/* Fixed Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/dashboard/analyze?restoreScroll=1")}
            aria-label="Back to job searches"
            title="Back to job searches"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white text-[#1d1d1f] shadow-2xs transition hover:bg-black/5 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight text-[#1d1d1f] sm:text-3xl">
              {analysis.job.title}
            </h1>
            <p className="mt-0.5 truncate text-xs text-[#6e6e73] sm:text-sm">
              {analysis.job.company}
              {analysis.job.location ? ` · ${analysis.job.location}` : ""}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            router.push(`/dashboard/resume-builder?analysisId=${analysis.id}`)
          }
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#7ce832] bg-[#8bf442] px-4 text-xs font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.3)] transition hover:bg-[#7ee934] active:scale-95"
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Create Tailored Resume</span>
          <span className="sm:hidden">Resume</span>
        </button>
      </div>

      {/* iOS Segmented Control (Mobile Only) */}
      <div className="grid grid-cols-2 gap-1 rounded-full bg-black/5 p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            mobileTab === "chat"
              ? "bg-white text-[#1d1d1f] shadow-2xs"
              : "text-[#6e6e73]"
          }`}
        >
          <Bot className="h-3.5 w-3.5 text-[#4ca812]" />
          AI Advisor
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("insights")}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            mobileTab === "insights"
              ? "bg-white text-[#1d1d1f] shadow-2xs"
              : "text-[#6e6e73]"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#4ca812]" />
          Job Insights
        </button>
      </div>

      {/* 50/50 Split Screen on Desktop; Segmented Single View on Mobile */}
      <div className="-mx-3 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:gap-0">
        {/* Left Half: Job Details & Analytics */}
        <div
          className={`min-w-0 px-3 pb-8 lg:h-full lg:overflow-hidden lg:pt-2 lg:pb-8 ${
            mobileTab === "insights" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="space-y-5 rounded-3xl border border-black/6 bg-white p-5 shadow-[0_8px_28px_rgba(0,0,0,0.06)] sm:p-6 lg:h-full lg:overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-tight text-[#1d1d1f] sm:text-xl">
                  {analysis.job.title}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6e6e73]">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {analysis.job.company}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {analysis.job.location}
                  </span>
                  {analysis.job.url && (
                    <a
                      href={analysis.job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#4ca812] hover:underline"
                    >
                      Posting <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              <span
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${getGradeColor(
                  analysis.fitGrade
                )}`}
              >
                Grade {analysis.fitGrade}
              </span>
            </div>

          <div className="flex items-center justify-around rounded-2xl bg-[#f5f5f7] py-4">
            <FitScoreRing
              percentage={analysis.selectionProbability}
              label="Selection Odds"
              variant="selection"
            />
            <div className="h-12 w-px bg-black/10" />
            <FitScoreRing
              percentage={analysis.rejectionProbability}
              label="Rejection Risk"
              variant="rejection"
            />
          </div>

          <p className="text-sm leading-relaxed text-[#424245]">
            {analysis.executiveSummary}
          </p>

          {analysis.immigrationAndWorkAuth && (
            <div className="rounded-2xl border border-black/5 bg-[#f5f5f7]/70 p-4 text-xs">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-[#1d1d1f]">
                  <Globe2 className="h-3.5 w-3.5 text-[#4ca812]" />
                  {analysis.immigrationAndWorkAuth.visaCategory}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    analysis.immigrationAndWorkAuth.riskLevel === "Low"
                      ? "bg-emerald-100 text-emerald-700"
                      : analysis.immigrationAndWorkAuth.riskLevel === "Medium"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {analysis.immigrationAndWorkAuth.riskLevel} Visa Risk
                </span>
              </div>
              <p className="leading-relaxed text-[#424245]">
                {analysis.immigrationAndWorkAuth.policyAndNewsNotes}
              </p>
            </div>
          )}

          {analysis.matchedSkills?.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold tracking-wide text-emerald-700 uppercase">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Matched Skills
              </p>
              <div className="flex flex-wrap gap-1.5">
                {analysis.matchedSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {analysis.missingSkills?.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold tracking-wide text-rose-700 uppercase">
                <XCircle className="h-3.5 w-3.5" />
                Missing Skills
              </p>
              <div className="flex flex-wrap gap-1.5">
                {analysis.missingSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {analysis.strengths?.length > 0 && (
            <div className="text-xs text-[#424245]">
              <p className="mb-1 font-semibold text-emerald-700">Strengths</p>
              <ul className="list-disc space-y-1 pl-4">
                {analysis.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {analysis.redFlags?.length > 0 && (
            <div className="text-xs text-[#424245]">
              <p className="mb-1 flex items-center gap-1 font-semibold text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                Risks / Red Flags
              </p>
              <ul className="list-disc space-y-1 pl-4">
                {analysis.redFlags.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {analysis.recommendations?.length > 0 && (
            <div className="text-xs text-[#424245]">
              <p className="mb-1 flex items-center gap-1 font-semibold text-[#4ca812]">
                <Sparkles className="h-3.5 w-3.5" />
                Recommendations
              </p>
              <ul className="list-disc space-y-1 pl-4">
                {analysis.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}

            <div className="border-t border-black/5 pt-4 text-xs text-[#424245]">
              <p className="mb-1.5 font-semibold text-[#1d1d1f]">
                Job Description Summary
              </p>
              <p className="leading-relaxed whitespace-pre-line">
                {analysis.job.description}
              </p>
            </div>
          </div>
        </div>

        {/* Right Half: LangGraph Guardrailed AI Chat */}
        <div
          className={`min-w-0 px-3 pb-8 lg:h-full lg:overflow-hidden lg:pt-2 lg:pb-8 ${
            mobileTab === "chat" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="relative flex min-h-[70dvh] flex-col overflow-hidden rounded-3xl border border-black/6 bg-white shadow-[0_8px_28px_rgba(0,0,0,0.06)] lg:h-full lg:min-h-0">
            <div className="flex items-center justify-between border-b border-black/5 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setHistoryOpen((prev) => !prev)}
                  aria-label="Toggle chat history"
                  title="Chat history"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] transition hover:bg-black/8 active:scale-95"
                >
                  <PanelLeft className="h-4 w-4 text-[#4ca812]" />
                </button>
                <p className="text-sm font-semibold text-[#1d1d1f]">
                  Job Deep-Dive AI Advisor
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  startNewChat();
                  setHistoryOpen(false);
                }}
                title="New Chat"
                aria-label="New Chat"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#7ce832] bg-[#8bf442] text-[#111827] transition hover:bg-[#7ee934] active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Slide-In Chat History Drawer */}
            <div
              className={`absolute inset-0 z-20 transition-opacity duration-250 ${
                historyOpen
                  ? "pointer-events-auto opacity-100"
                  : "pointer-events-none opacity-0"
              }`}
              aria-hidden={!historyOpen}
            >
              <div
                onClick={() => setHistoryOpen(false)}
                className="absolute inset-0 bg-black/20 backdrop-blur-[1px]"
              />
              <aside
                className={`relative flex h-full w-72 max-w-[82%] flex-col border-r border-black/8 bg-white shadow-[12px_0_32px_rgba(0,0,0,0.10)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                  historyOpen ? "translate-x-0" : "-translate-x-full"
                }`}
              >
                <div className="flex items-center justify-between border-b border-black/6 px-4 py-3.5">
                  <span className="text-xs font-semibold tracking-wide text-[#6e6e73] uppercase">
                    Chat History
                  </span>
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(false)}
                    aria-label="Close chat history"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/5 text-[#6e6e73] transition hover:bg-black/10 hover:text-[#1d1d1f]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="p-3">
                  <button
                    type="button"
                    onClick={() => {
                      startNewChat();
                      setHistoryOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#7ce832] bg-[#8bf442] px-3 py-2 text-xs font-semibold text-[#111827] transition hover:bg-[#7ee934]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Chat
                  </button>
                </div>

                <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
                  {threads.length === 0 ? (
                    <p className="px-2 py-6 text-center text-xs text-[#86868b]">
                      No saved chats for this job yet.
                    </p>
                  ) : (
                    threads.map((t) => {
                      const isActive = t.id === activeThreadId;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            selectThread(t.id);
                            setHistoryOpen(false);
                          }}
                          className={`flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition ${
                            isActive
                              ? "border border-[#7ce832] bg-[#f4fded] text-[#111827]"
                              : "text-[#424245] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                          }`}
                        >
                          <MessageSquare
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive ? "text-[#4ca812]" : "text-[#86868b]"
                            }`}
                          />
                          <span className="truncate">{t.title}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </aside>
            </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <Sparkles className="mb-3 h-8 w-8 text-[#4ca812]/75" />
                <p className="text-sm font-semibold text-[#1d1d1f]">
                  Ask anything about this role &amp; your fit
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#6e6e73]">
                  I have the full job description, your resume, skill gaps, and
                  visa/work-permit analysis loaded.
                </p>

                <div className="mt-6 grid w-full max-w-md gap-2">
                  {STARTER_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="cursor-pointer rounded-2xl border border-[#d2d2d7] bg-[#f5f5f7]/60 px-4 py-2.5 text-left text-xs font-medium text-[#1d1d1f] transition hover:border-[#7ce832] hover:bg-[#f4fded]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-2xl border border-[#7ce832] bg-[#8bf442] px-4 py-2.5 text-sm leading-relaxed font-medium text-[#111827]">
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={`w-full border-b border-black/5 pb-4 last:border-b-0 ${
                      m.blocked
                        ? "rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
                        : ""
                    }`}
                  >
                    <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#6e6e73]">
                      <Bot className="h-3.5 w-3.5 text-[#4ca812]" />
                      <span>JobLens AI Advisor</span>
                    </div>
                    <FormattedMarkdown content={m.content} />
                  </div>
                )
              )
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#6e6e73]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4ca812]" />
                Thinking with LangGraph...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {error && (
            <div className="mx-6 mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-black/5 p-3.5 sm:p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              maxLength={2000}
              placeholder="Ask about skill gaps, visa strategy, interview prep..."
              className="min-w-0 flex-1 rounded-full border border-[#d2d2d7] bg-[#f5f5f7]/60 px-4 py-2.5 text-base text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#7ce832] focus:bg-white focus:outline-none sm:text-sm"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#7ce832] bg-[#8bf442] text-[#111827] shadow-[0_4px_14px_rgba(139,244,66,0.28)] transition hover:bg-[#7ee934] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
        </div>
      </div>
    </div>
  );
}

export default function JobChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24 text-[#6e6e73]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading AI Chat...
        </div>
      }
    >
      <JobChatContent />
    </Suspense>
  );
}

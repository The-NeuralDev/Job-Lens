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
  Plus,
  Send,
  Sparkles,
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
          href="/dashboard/analyze"
          className="mt-4 rounded-full bg-[#0071e3] px-5 py-2.5 text-sm font-medium text-white"
        >
          Back to Job Searches
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/analyze"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6e6e73] hover:text-[#1d1d1f]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Job Searches
        </Link>

        <button
          type="button"
          onClick={() =>
            router.push(`/dashboard/resume-builder?analysisId=${analysis.id}`)
          }
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#7ce832] bg-[#8bf442] px-4 py-2 text-xs font-semibold text-[#111827] shadow-[0_4px_14px_rgba(139,244,66,0.3)] transition hover:bg-[#7ee934]"
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          Create Tailored Resume
        </button>
      </div>

      {/* 50/50 Split Screen */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left Half: Job Details & Analytics */}
        <div className="max-h-[calc(100vh-170px)] space-y-5 overflow-y-auto rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#1d1d1f]">
                {analysis.job.title}
              </h1>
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
                    className="inline-flex items-center gap-1 text-[#0071e3] hover:underline"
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
                  <Globe2 className="h-3.5 w-3.5 text-[#0071e3]" />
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
              <p className="mb-1 flex items-center gap-1 font-semibold text-[#0071e3]">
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

        {/* Right Half: LangGraph Guardrailed AI Chat */}
        <div className="flex h-[calc(100vh-170px)] flex-col rounded-3xl border border-black/5 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-black/5 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071e3]/10 text-[#0071e3]">
                <Bot className="h-4 w-4" />
              </div>
              <p className="text-sm font-semibold text-[#1d1d1f]">
                Job Deep-Dive AI Advisor
              </p>
            </div>

            <button
              type="button"
              onClick={startNewChat}
              title="New Chat"
              aria-label="New Chat"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#7ce832] bg-[#8bf442] text-[#111827] transition hover:bg-[#7ee934]"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          {threads.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-black/5 bg-[#f9fafb] px-6 py-2">
              {threads.map((t) => {
                const isActive = t.id === activeThreadId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectThread(t.id)}
                    title={t.title}
                    className={`inline-flex max-w-[190px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                      isActive
                        ? "border-[#7ce832] bg-[#f4fded] text-[#111827]"
                        : "border-black/8 bg-white text-[#6e6e73] hover:text-[#1d1d1f]"
                    }`}
                  >
                    <MessageSquare className="h-3 w-3 shrink-0" />
                    <span className="truncate">{t.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <Sparkles className="mb-3 h-8 w-8 text-[#0071e3]/60" />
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
                      className="rounded-2xl border border-[#d2d2d7] bg-[#f5f5f7]/60 px-4 py-2.5 text-left text-xs font-medium text-[#1d1d1f] transition hover:border-[#0071e3] hover:bg-blue-50/40"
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
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0071e3]" />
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
            className="flex items-center gap-2 border-t border-black/5 p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              maxLength={2000}
              placeholder="Ask about skill gaps, visa strategy, interview prep..."
              className="flex-1 rounded-2xl border border-[#d2d2d7] bg-[#f5f5f7]/60 px-4 py-2.5 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#7ce832] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-[#7ce832] bg-[#8bf442] text-[#111827] transition hover:bg-[#7ee934] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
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

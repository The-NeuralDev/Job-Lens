"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  Globe2,
  MapPin,
  MessageSquare,
  Sparkles,
  XCircle,
} from "lucide-react";
import { FitScoreRing } from "@/components/analytics/fit-score-ring";
import { getGradeColor } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import type { JobAnalysisResult } from "@/types/analysis";

interface JobCardProps {
  analysis: JobAnalysisResult;
}

export function JobCard({ analysis }: JobCardProps) {
  const router = useRouter();
  const setSelectedAnalysisId = useAppStore((s) => s.setSelectedAnalysisId);
  const [expanded, setExpanded] = useState(false);

  function handleTailorResume() {
    if (analysis.id) {
      setSelectedAnalysisId(analysis.id);
      router.push(`/dashboard/resume-builder?analysisId=${analysis.id}`);
    }
  }

  function handleOpenChat() {
    if (analysis.id) {
      setSelectedAnalysisId(analysis.id);
      router.push(`/dashboard/job-chat?analysisId=${analysis.id}`);
    }
  }

  return (
    <div className="flex flex-col justify-between rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition hover:shadow-[0_12px_36px_rgba(0,0,0,0.07)]">
      <div>
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold tracking-tight text-[#1d1d1f]">
              {analysis.job.title}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6e6e73]">
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {analysis.job.company}
              </span>
              {analysis.job.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {analysis.job.location}
                </span>
              )}
              {analysis.job.url && (
                <a
                  href={analysis.job.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0071e3] hover:underline"
                >
                  Posting
                  <ExternalLink className="h-3 w-3" />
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

        {/* Probability Rings */}
        <div className="my-5 flex items-center justify-around rounded-2xl bg-[#f5f5f7] py-4">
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

        {/* Summary */}
        <p className="text-sm leading-relaxed text-[#424245]">
          {analysis.executiveSummary}
        </p>

        {/* Work Authorization & Immigration Pill */}
        {analysis.immigrationAndWorkAuth && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-black/5 bg-[#f5f5f7]/80 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[#1d1d1f]">
              <Globe2 className="h-3.5 w-3.5 shrink-0 text-[#0071e3]" />
              {analysis.immigrationAndWorkAuth.visaCategory}
            </span>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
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
        )}

        {/* Matched Skills */}
        {analysis.matchedSkills?.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold tracking-wide text-emerald-700 uppercase">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Inlined / Matched Skills
            </p>
            <div className="flex flex-wrap gap-1.5">
              {analysis.matchedSkills.slice(0, 8).map((s) => (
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

        {/* Missing Skills */}
        {analysis.missingSkills?.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold tracking-wide text-rose-700 uppercase">
              <XCircle className="h-3.5 w-3.5" />
              Outlined / Missing Skills
            </p>
            <div className="flex flex-wrap gap-1.5">
              {analysis.missingSkills.slice(0, 8).map((s) => (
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

        {/* Expandable Details */}
        {expanded && (
          <div className="mt-5 space-y-4 border-t border-black/5 pt-4 text-xs text-[#424245]">
            {analysis.experienceMatch && (
              <div>
                <p className="font-semibold text-[#1d1d1f]">Experience Match</p>
                <p className="mt-0.5">{analysis.experienceMatch.assessment}</p>
              </div>
            )}

            {analysis.immigrationAndWorkAuth && (
              <div>
                <p className="flex items-center gap-1 font-semibold text-[#1d1d1f]">
                  <Globe2 className="h-3.5 w-3.5 text-[#0071e3]" />
                  Immigration &amp; Work Permit Context
                </p>
                <p className="mt-0.5">
                  {analysis.immigrationAndWorkAuth.policyAndNewsNotes}
                </p>
              </div>
            )}

            {analysis.strengths?.length > 0 && (
              <div>
                <p className="font-semibold text-emerald-700">Key Strengths</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {analysis.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.redFlags?.length > 0 && (
              <div>
                <p className="flex items-center gap-1 font-semibold text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Risks / Red Flags
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {analysis.redFlags.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.recommendations?.length > 0 && (
              <div>
                <p className="flex items-center gap-1 font-semibold text-[#0071e3]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Recommendations
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {analysis.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-6 flex items-center justify-between gap-3 border-t border-black/5 pt-4">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#6e6e73] hover:text-[#1d1d1f]"
        >
          {expanded ? (
            <>
              Less details <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Full breakdown <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!analysis.id || analysis.job.scrapeStatus === "fallback"}
            onClick={handleOpenChat}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-4 py-2 text-xs font-medium text-[#1d1d1f] transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#0071e3]" />
            AI Chat
          </button>

          <button
            type="button"
            disabled={!analysis.id || analysis.job.scrapeStatus === "fallback"}
            onClick={handleTailorResume}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Create Tailored Resume
          </button>
        </div>
      </div>
    </div>
  );
}

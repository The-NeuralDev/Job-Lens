"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Loader2,
  Palette,
  Sparkles,
} from "lucide-react";
import { ResumeHtmlPreview } from "@/components/resume-builder/resume-html-preview";
import { useAppStore } from "@/stores/app-store";
import type {
  ParsedResume,
  ResumeLayoutId,
  ResumeStyleConfig,
} from "@/types/resume";

const LAYOUTS: { id: ResumeLayoutId; name: string; desc: string }[] = [
  { id: "modern", name: "Modern", desc: "Left accent bar & skill chips" },
  { id: "classic", name: "Classic", desc: "Centered header & clean rules" },
  { id: "minimal", name: "Minimal", desc: "Apple-inspired airy layout" },
  { id: "executive", name: "Executive", desc: "Bold accented title & structure" },
];

const ACCENT_COLORS = [
  { name: "Apple Blue", value: "#0071e3" },
  { name: "Graphite", value: "#1d1d1f" },
  { name: "Emerald", value: "#059669" },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Burgundy", value: "#9f1239" },
];

function ResumeBuilderContent() {
  const searchParams = useSearchParams();
  const queryAnalysisId = searchParams.get("analysisId");

  const { analyses, setAnalyses, selectedAnalysisId, setSelectedAnalysisId } =
    useAppStore();

  const activeAnalysisId = queryAnalysisId || selectedAnalysisId;

  const [layout, setLayout] = useState<ResumeLayoutId>("modern");
  const [styleConfig, setStyleConfig] = useState<ResumeStyleConfig>({
    fontFamily: "Inter",
    accentColor: "#0071e3",
    fontSize: "standard",
    sectionOrder: ["summary", "experience", "skills", "projects", "education"],
    showDividers: true,
  });

  const [tailoredResume, setTailoredResume] = useState<ParsedResume | null>(
    null
  );
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (analyses.length === 0) {
      fetch("/api/jobs/analyze")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.analyses?.length) {
            setAnalyses(data.analyses);
            if (!activeAnalysisId && data.analyses[0].id) {
              setSelectedAnalysisId(data.analyses[0].id);
            }
          }
        })
        .catch(() => null);
    } else if (!activeAnalysisId && analyses[0]?.id) {
      setSelectedAnalysisId(analyses[0].id);
    }
  }, [analyses, activeAnalysisId, setAnalyses, setSelectedAnalysisId]);

  const handleGenerate = useCallback(
    async (targetId: string) => {
      setError(null);
      setGenerating(true);
      try {
        const res = await fetch("/api/resume/tailor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ analysisId: targetId }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to tailor resume");
        }
        setTailoredResume(data.tailoredResume);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to generate resume"
        );
      } finally {
        setGenerating(false);
      }
    },
    []
  );

  useEffect(() => {
    if (queryAnalysisId && !tailoredResume && !generating) {
      handleGenerate(queryAnalysisId);
    }
  }, [queryAnalysisId, tailoredResume, generating, handleGenerate]);

  async function handleExportPdf() {
    if (!tailoredResume) return;
    setError(null);
    setExporting(true);
    try {
      const res = await fetch("/api/pdf/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysisId: activeAnalysisId,
          content: tailoredResume,
          layout,
          styleConfig,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to export PDF");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(tailoredResume.name || "Resume").replace(
        /[^a-zA-Z0-9_-]/g,
        "_"
      )}_Tailored.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setExporting(false);
    }
  }

  function moveSection(index: number, direction: -1 | 1) {
    const next = [...styleConfig.sectionOrder];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setStyleConfig({ ...styleConfig, sectionOrder: next });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1d1d1f]">
            Tailored Resume Builder
          </h1>
          <p className="mt-1 text-sm text-[#6e6e73]">
            Customize layout, typography, and accent colors — automatically
            constrained to fit cleanly within 2 pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeAnalysisId && (
            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate(activeAnalysisId)}
              className="inline-flex items-center gap-2 rounded-full border border-[#d2d2d7] bg-white px-4 py-2.5 text-sm font-medium text-[#1d1d1f] transition hover:bg-black/5 disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-[#0071e3]" />
              )}
              {tailoredResume ? "Regenerate with AI" : "Generate Tailored Resume"}
            </button>
          )}

          <button
            type="button"
            disabled={!tailoredResume || exporting}
            onClick={handleExportPdf}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#7ce832] bg-[#8bf442] px-5 py-2.5 text-sm font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.3)] transition hover:bg-[#7ee934] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Export as PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Controls */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Target Job Selector */}
          <div className="rounded-3xl border border-black/5 bg-white p-5 shadow-xs">
            <label className="mb-2 block text-xs font-semibold tracking-wide text-[#6e6e73] uppercase">
              Target Job
            </label>
            <select
              value={activeAnalysisId || ""}
              onChange={(e) => {
                setSelectedAnalysisId(e.target.value);
                setTailoredResume(null);
              }}
              className="w-full rounded-xl border border-[#d2d2d7] bg-[#f5f5f7]/50 px-3 py-2.5 text-sm text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
            >
              <option value="" disabled>
                Select an analyzed job...
              </option>
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.job.title} — {a.job.company} ({a.selectionProbability}%)
                </option>
              ))}
            </select>
          </div>

          {/* Layout Selector */}
          <div className="rounded-3xl border border-black/5 bg-white p-5 shadow-xs">
            <p className="mb-3 text-xs font-semibold tracking-wide text-[#6e6e73] uppercase">
              Layout Template
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayout(l.id)}
                  className={`rounded-2xl border p-3 text-left transition ${
                    layout === l.id
                      ? "border-[#0071e3] bg-blue-50/40"
                      : "border-black/10 hover:border-[#86868b]"
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1d1d1f]">
                    {l.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#6e6e73]">{l.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Style Customizer */}
          <div className="space-y-4 rounded-3xl border border-black/5 bg-white p-5 shadow-xs">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#6e6e73] uppercase">
              <Palette className="h-3.5 w-3.5" />
              Style &amp; Spacing
            </p>

            {/* Font Family */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#1d1d1f]">
                Font Family
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["Inter", "Georgia", "Helvetica"] as const).map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() =>
                      setStyleConfig({ ...styleConfig, fontFamily: font })
                    }
                    className={`rounded-xl border py-2 text-xs font-medium transition ${
                      styleConfig.fontFamily === font
                        ? "border-[#0071e3] bg-blue-50/50 text-[#0071e3]"
                        : "border-[#d2d2d7] text-[#1d1d1f]"
                    }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            </div>

            {/* Density / 2-page fit */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#1d1d1f]">
                Density (2-Page Fit)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["compact", "standard", "relaxed"] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() =>
                      setStyleConfig({ ...styleConfig, fontSize: size })
                    }
                    className={`rounded-xl border py-2 text-xs font-medium capitalize transition ${
                      styleConfig.fontSize === size
                        ? "border-[#0071e3] bg-blue-50/50 text-[#0071e3]"
                        : "border-[#d2d2d7] text-[#1d1d1f]"
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Color */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#1d1d1f]">
                Accent Color
              </label>
              <div className="flex items-center gap-2.5">
                {ACCENT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.name}
                    onClick={() =>
                      setStyleConfig({ ...styleConfig, accentColor: c.value })
                    }
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      styleConfig.accentColor === c.value
                        ? "scale-110 border-[#1d1d1f]"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </div>

            {/* Dividers Toggle */}
            <label className="flex cursor-pointer items-center justify-between pt-1 text-xs font-medium text-[#1d1d1f]">
              <span>Section Dividers</span>
              <input
                type="checkbox"
                checked={styleConfig.showDividers}
                onChange={(e) =>
                  setStyleConfig({
                    ...styleConfig,
                    showDividers: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#0071e3]"
              />
            </label>
          </div>

          {/* Section Ordering */}
          <div className="rounded-3xl border border-black/5 bg-white p-5 shadow-xs">
            <p className="mb-3 text-xs font-semibold tracking-wide text-[#6e6e73] uppercase">
              Section Order
            </p>
            <div className="space-y-1.5">
              {styleConfig.sectionOrder.map((sec, idx) => (
                <div
                  key={sec}
                  className="flex items-center justify-between rounded-xl bg-[#f5f5f7] px-3 py-2 text-xs font-medium capitalize text-[#1d1d1f]"
                >
                  <span>{sec}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      className="rounded p-1 hover:bg-black/10 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === styleConfig.sectionOrder.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      className="rounded p-1 hover:bg-black/10 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Summary Editor */}
          {tailoredResume && (
            <div className="rounded-3xl border border-black/5 bg-white p-5 shadow-xs">
              <label className="mb-2 block text-xs font-semibold tracking-wide text-[#6e6e73] uppercase">
                Edit Summary
              </label>
              <textarea
                rows={4}
                value={tailoredResume.summary}
                onChange={(e) =>
                  setTailoredResume({
                    ...tailoredResume,
                    summary: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-[#d2d2d7] bg-[#f5f5f7]/40 p-3 text-xs leading-relaxed text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
              />
            </div>
          )}
        </aside>

        {/* Right Live 2-Page Preview */}
        <div className="lg:col-span-8">
          {generating ? (
            <div className="flex h-[600px] flex-col items-center justify-center rounded-3xl border border-black/5 bg-white text-center">
              <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#0071e3]" />
              <p className="text-sm font-medium text-[#1d1d1f]">
                Tailoring your resume with Gemini...
              </p>
              <p className="mt-1 text-xs text-[#6e6e73]">
                Aligning keywords, quantifying impact, and fitting within 2
                pages.
              </p>
            </div>
          ) : tailoredResume ? (
            <ResumeHtmlPreview
              resume={tailoredResume}
              layout={layout}
              styleConfig={styleConfig}
            />
          ) : (
            <div className="flex h-[540px] flex-col items-center justify-center rounded-3xl border border-black/5 bg-white p-8 text-center">
              <Sparkles className="mb-3 h-8 w-8 text-[#0071e3]" />
              <h2 className="text-lg font-semibold text-[#1d1d1f]">
                Select a job &amp; generate your tailored resume
              </h2>
              <p className="mt-1 max-w-md text-sm text-[#6e6e73]">
                Choose an analyzed job on the left and click &ldquo;Generate
                Tailored Resume&rdquo; to create an ATS-optimized 2-page PDF.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResumeBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24 text-[#6e6e73]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading Resume Builder...
        </div>
      }
    >
      <ResumeBuilderContent />
    </Suspense>
  );
}

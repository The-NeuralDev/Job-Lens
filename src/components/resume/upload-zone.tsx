"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { useAppStore, type ResumeRecord } from "@/stores/app-store";

export function ResumeUploadZone() {
  const router = useRouter();
  const { activeResume, setActiveResume } = useAppStore();
  const [recentResumes, setRecentResumes] = useState<ResumeRecord[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pastedText, setPastedText] = useState("");

  useEffect(() => {
    fetch("/api/resume/upload")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.resumes?.length) {
          setRecentResumes(data.resumes);
          if (!activeResume) {
            setActiveResume(data.resumes[0]);
          }
        }
      })
      .catch(() => null);
  }, [activeResume, setActiveResume]);

  const uploadFile = useCallback(
    async (file: File) => {
      setError(null);

      if (
        !file.name.toLowerCase().endsWith(".pdf") &&
        file.type !== "application/pdf"
      ) {
        setError(
          "Only PDF files are accepted. Please upload a proper resume PDF."
        );
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        setError(
          "File size exceeds the 5MB limit. Please upload a smaller resume PDF."
        );
        return;
      }

      setUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/resume/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Upload failed");
          return;
        }
        setActiveResume(data.resume);
        setRecentResumes((prev) => [data.resume, ...prev]);
      } catch {
        setError("Failed to upload resume. Please try again.");
      } finally {
        setUploading(false);
      }
    },
    [setActiveResume]
  );

  async function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("rawText", pastedText);
      const res = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to process pasted resume");
        return;
      }
      setActiveResume(data.resume);
      setRecentResumes((prev) => [data.resume, ...prev]);
      setPasteMode(false);
    } catch {
      setError("Failed to process resume text.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1d1d1f]">
            Upload your current resume
          </h1>
          <p className="mt-1.5 text-sm text-[#6e6e73]">
            Your resume serves as the baseline for all LinkedIn job match
            analyses and tailored PDF generation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPasteMode(!pasteMode)}
          className="rounded-full border border-[#d2d2d7] bg-white px-4 py-2 text-xs font-medium text-[#1d1d1f] transition hover:bg-black/5"
        >
          {pasteMode ? "Upload PDF Instead" : "Paste Resume Text"}
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!pasteMode ? (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) uploadFile(file);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed bg-white p-12 text-center transition ${
            dragging
              ? "border-[#0071e3] bg-blue-50/40"
              : "border-[#d2d2d7] hover:border-[#86868b]"
          }`}
        >
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) uploadFile(file);
            }}
          />

          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5f5f7] text-[#0071e3]">
            {uploading ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <UploadCloud className="h-6 w-6" />
            )}
          </div>

          <p className="mt-4 text-base font-medium text-[#1d1d1f]">
            {uploading
              ? "Validating & scanning your resume..."
              : "Drop your resume PDF here, or click to browse"}
          </p>
          <p className="mt-1 text-xs text-[#6e6e73]">
            PDF only · Max 5MB · Text-based resume PDF
          </p>
        </label>
      ) : (
        <form
          onSubmit={handlePasteSubmit}
          className="rounded-3xl border border-black/5 bg-white p-6 shadow-xs"
        >
          <textarea
            rows={10}
            required
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="Paste your full resume text here..."
            className="w-full rounded-2xl border border-[#d2d2d7] bg-[#f5f5f7]/50 p-4 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:bg-white focus:outline-none"
          />
          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-full bg-[#0071e3] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#0077ed] disabled:opacity-60"
            >
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              Save &amp; Parse Resume
            </button>
          </div>
        </form>
      )}

      {/* Active Resume Summary */}
      {activeResume && (
        <div className="rounded-3xl border border-black/5 bg-white p-7 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium tracking-wide text-emerald-600 uppercase">
                  Active Baseline Resume
                </p>
                <h2 className="text-lg font-semibold text-[#1d1d1f]">
                  {activeResume.parsedData?.name || activeResume.fileName}
                </h2>
                <p className="text-xs text-[#6e6e73]">
                  {activeResume.fileName}
                  {activeResume.parsedData?.totalYearsExperience
                    ? ` · ${activeResume.parsedData.totalYearsExperience}+ yrs experience`
                    : ""}
                </p>
              </div>
            </div>

            <button
              onClick={() => router.push("/dashboard/analyze")}
              className="inline-flex items-center gap-2 rounded-full bg-[#0071e3] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#0077ed]"
            >
              Continue to Job Analysis
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {activeResume.parsedData?.summary && (
            <p className="mt-5 text-sm leading-relaxed text-[#424245]">
              {activeResume.parsedData.summary}
            </p>
          )}

          {activeResume.parsedData?.skills &&
            activeResume.parsedData.skills.length > 0 && (
              <div className="mt-5">
                <p className="mb-2.5 text-xs font-medium tracking-wide text-[#6e6e73] uppercase">
                  Detected Skills
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeResume.parsedData.skills.slice(0, 24).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-[#f5f5f7] px-3 py-1 text-xs font-medium text-[#1d1d1f]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Previous Resumes */}
      {recentResumes.length > 1 && (
        <div className="space-y-3">
          <h3 className="text-xs font-medium tracking-wide text-[#6e6e73] uppercase">
            Previously Uploaded
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentResumes.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveResume(r)}
                className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
                  activeResume?.id === r.id
                    ? "border-[#0071e3] bg-blue-50/40"
                    : "border-black/5 bg-white hover:border-[#d2d2d7]"
                }`}
              >
                <FileText className="h-5 w-5 shrink-0 text-[#6e6e73]" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#1d1d1f]">
                    {r.fileName}
                  </p>
                  <p className="text-xs text-[#6e6e73]">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  FileText,
  Loader2,
  UploadCloud,
} from "lucide-react";
import type { ResumeRecord } from "@/stores/app-store";

interface ResumeRequiredDialogProps {
  open: boolean;
  onSuccess: (resume: ResumeRecord) => void;
}

const SCAN_MESSAGES = [
  "Uploading & scanning your resume...",
  "Extracting skills & experience...",
  "Building your candidate profile...",
];

export function ResumeRequiredDialog({
  open,
  onSuccess,
}: ResumeRequiredDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scanMsgIndex, setScanMsgIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!uploading) return;
    const timer = setInterval(() => {
      setScanMsgIndex((prev) => (prev + 1) % SCAN_MESSAGES.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [uploading]);

  if (!open || !mounted) return null;

  async function processFile(file: File) {
    setError(null);

    if (
      !file.name.toLowerCase().endsWith(".pdf") &&
      file.type !== "application/pdf"
    ) {
      setError("Only PDF files are accepted. Please upload a resume PDF.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError(
        "File size exceeds the 5MB limit. Please upload a smaller resume PDF."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setScanMsgIndex(0);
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
        throw new Error(data.error || "Failed to process resume PDF.");
      }
      if (data.resume) {
        onSuccess(data.resume);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload resume PDF."
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Upload Your Resume"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-black/8 bg-white shadow-[0_24px_80px_rgba(0,0,0,0.18)]">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-black/8 px-6 py-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8bf442]/20 text-[#3c8c0a]">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1d1d1f]">
              Upload Your Resume
            </h2>
            <p className="mt-0.5 text-xs text-[#6e6e73]">
              A resume PDF is required before you can start analyzing job
              postings.
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!uploading) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => {
              if (!uploading) fileInputRef.current?.click();
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragging
                ? "border-[#7ce832] bg-[#8bf442]/10"
                : "border-black/15 bg-[#f9fafb] hover:border-[#7ce832] hover:bg-[#8bf442]/5"
            } ${uploading ? "pointer-events-none opacity-80" : ""}`}
          >
            {uploading ? (
              <>
                <Loader2 className="h-8 w-8 animate-spin text-[#4ca812]" />
                <p className="mt-3 text-sm font-semibold text-[#1d1d1f]">
                  {SCAN_MESSAGES[scanMsgIndex]}
                </p>
                <p className="mt-1 text-xs text-[#6e6e73]">
                  This usually takes a few seconds.
                </p>
              </>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-xs">
                  <UploadCloud className="h-6 w-6 text-[#4ca812]" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#1d1d1f]">
                  Click to upload or drag &amp; drop your resume
                </p>
                <p className="mt-1 text-xs text-[#6e6e73]">
                  PDF only · Max 5 MB
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

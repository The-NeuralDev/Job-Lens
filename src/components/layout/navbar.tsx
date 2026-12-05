"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  FileText,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { UserGreeting } from "@/components/landing/user-greeting";

interface NavbarProps {
  user: {
    name?: string | null;
    email?: string | null;
  };
}

export function Navbar({ user }: NavbarProps) {
  const { activeResume, resumes, setActiveResume, setResumes } = useAppStore();
  const [hoverOpen, setHoverOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resumes.length === 0) {
      fetch("/api/resume/upload")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.resumes?.length) {
            setResumes(data.resumes);
            if (!activeResume) {
              setActiveResume(data.resumes[0]);
            }
          }
        })
        .catch(() => null);
    }
  }, [resumes.length, activeResume, setActiveResume, setResumes]);

  async function handleNewResumeSelected(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadWarning(null);
    setHoverOpen(false);

    if (
      !file.name.toLowerCase().endsWith(".pdf") &&
      file.type !== "application/pdf"
    ) {
      setUploadWarning("Only PDF files are accepted. Please upload a resume PDF.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadWarning("File exceeds the 5MB limit. Please upload a smaller PDF.");
      if (fileInputRef.current) fileInputRef.current.value = "";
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
        setUploadWarning(data.error || "Invalid resume PDF.");
        return;
      }
      if (data.resume) {
        setActiveResume(data.resume);
      }
    } catch {
      setUploadWarning("Failed to upload resume PDF.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <header className="sticky top-0 z-30 bg-[#f5f5f7]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
        <Link
          href="/"
          className="text-base font-bold tracking-[0.22em] text-[#1d1d1f] uppercase"
        >
          JobLens
        </Link>

        <div className="flex items-center gap-4">
          {activeResume && (
            <div
              className="relative"
              onMouseEnter={() => setHoverOpen(true)}
              onMouseLeave={() => setHoverOpen(false)}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleNewResumeSelected}
                className="hidden"
              />

              <button
                type="button"
                className="inline-flex w-52 cursor-pointer items-center justify-between gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100/70"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    {uploading ? "Scanning..." : activeResume.fileName}
                  </span>
                </span>
                <ChevronDown
                  className={`h-3 w-3 shrink-0 transition-transform duration-300 ${
                    hoverOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Bouncy Hover Dropdown */}
              <div
                style={{
                  transition:
                    "transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease",
                }}
                className={`absolute top-full right-0 z-40 pt-2 ${
                  hoverOpen
                    ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                    : "pointer-events-none -translate-y-2 scale-90 opacity-0"
                }`}
              >
                <div className="w-72 rounded-2xl border border-black/10 bg-white p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.12)]">
                  {resumes.length > 0 && (
                    <div className="mb-1 max-h-56 space-y-0.5 overflow-y-auto border-b border-black/8 pb-1.5">
                      <p className="px-3 py-1 text-[10px] font-semibold tracking-wide text-[#86868b] uppercase">
                        Resume Versions ({resumes.length})
                      </p>
                      {resumes.map((res) => {
                        const isSelected = res.id === activeResume.id;
                        return (
                          <button
                            key={res.id}
                            type="button"
                            onClick={() => {
                              setActiveResume(res);
                              setHoverOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                              isSelected
                                ? "bg-emerald-50 font-semibold text-emerald-800"
                                : "text-[#1d1d1f] hover:bg-[#f5f5f7]"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate">{res.fileName}</p>
                              <p className="text-[10px] font-normal text-[#86868b]">
                                {new Date(res.createdAt).toLocaleDateString(
                                  undefined,
                                  {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  }
                                )}
                              </p>
                            </div>
                            {isSelected && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-[#1d1d1f] transition hover:bg-[#f5f5f7] active:scale-[0.98]"
                  >
                    <UploadCloud className="h-4 w-4 text-[#0071e3]" />
                    Upload new resume
                  </button>
                </div>
              </div>
            </div>
          )}

          <UserGreeting name={user.name} email={user.email} />
        </div>
      </div>

      {uploadWarning && (
        <div className="mx-auto max-w-7xl px-6 pb-3">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              {uploadWarning}
            </span>
            <button
              type="button"
              onClick={() => setUploadWarning(null)}
              className="text-amber-700 underline hover:text-amber-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

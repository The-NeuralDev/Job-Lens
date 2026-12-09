"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { signOut } from "next-auth/react";
import {
  AlertCircle,
  Briefcase,
  Check,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  UploadCloud,
  User,
  X,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import type { AccountPayload } from "@/app/api/account/route";

interface AccountDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (updatedName: string) => void;
}

const WORK_MODES = ["Any", "Remote", "Hybrid", "On-site"] as const;
const EMPLOYMENT_TYPES = [
  "Full-time",
  "Contract",
  "Part-time",
  "Internship",
] as const;

const EMPTY_ACCOUNT: AccountPayload = {
  name: "",
  email: "",
  headline: "",
  phone: "",
  currentLocation: "",
  yearsExperience: "",
  linkedinUrl: "",
  githubUrl: "",
  portfolioUrl: "",
  bio: "",
  targetRoles: [],
  preferredLocations: "",
  workMode: "Any",
  employmentType: "Full-time",
  expectedSalary: "",
  noticePeriod: "",
  willingToRelocate: false,
  visaSponsorship: false,
  hasGoogleApiKey: false,
  maskedGoogleApiKey: "",
  freeAnalysesUsed: 0,
  freeAnalysesLimit: 2,
  freeAnalysesRemaining: 2,
  onboardingCompleted: false,
  githubSyncedFields: [],
  analyzePreferences: {
    sortBy: "recent",
    favoritesOnly: false,
    fitGrades: [],
    visaRisk: "all",
    minScore: 0,
    searchQuery: "",
  },
};

export function AccountDialog({ open, onClose, onSaved }: AccountDialogProps) {
  const { activeResume, resumes, setActiveResume, setResumes } = useAppStore();
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "about" | "preferences" | "resumes" | "apiKey"
  >("about");
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<AccountPayload>(EMPTY_ACCOUNT);
  const [initialForm, setInitialForm] = useState<AccountPayload>(EMPTY_ACCOUNT);
  const [roleInput, setRoleInput] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [removeApiKey, setRemoveApiKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bodyHeight, setBodyHeight] = useState<number | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || !contentRef.current) return;
    const el = contentRef.current;
    const updateHeight = () => {
      const maxAllowed = Math.round(window.innerHeight * 0.66);
      setBodyHeight(Math.min(el.scrollHeight, maxAllowed));
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    window.addEventListener("resize", updateHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateHeight);
    };
  }, [open, activeTab, loading, form.targetRoles.length, error, testResult, removeApiKey, resumes.length, resumeError, uploadingResume]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setResumeError(null);
    setSavedNotice(false);
    setApiKeyInput("");
    setShowApiKey(false);
    setRemoveApiKey(false);
    setTestResult(null);
    setLoading(true);
    fetch("/api/account")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Failed to load"))))
      .then((data) => {
        if (data?.account) {
          setForm(data.account);
          setInitialForm(data.account);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load account");
      })
      .finally(() => setLoading(false));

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
  }, [open, resumes.length, activeResume, setActiveResume, setResumes]);

  async function handleResumeUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setResumeError(null);

    if (
      !file.name.toLowerCase().endsWith(".pdf") &&
      file.type !== "application/pdf"
    ) {
      setResumeError("Only PDF files are accepted. Please upload a resume PDF.");
      if (resumeInputRef.current) resumeInputRef.current.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setResumeError("File exceeds the 5MB limit. Please upload a smaller PDF.");
      if (resumeInputRef.current) resumeInputRef.current.value = "";
      return;
    }

    setUploadingResume(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Invalid resume PDF.");
      }
      if (data.resume) {
        setActiveResume(data.resume);
      }
    } catch (err) {
      setResumeError(
        err instanceof Error ? err.message : "Failed to upload resume PDF."
      );
    } finally {
      setUploadingResume(false);
      if (resumeInputRef.current) resumeInputRef.current.value = "";
    }
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const isDirty =
    !loading &&
    (JSON.stringify(form) !== JSON.stringify(initialForm) ||
      apiKeyInput.trim().length > 0 ||
      removeApiKey);
  const showFooter = isDirty || savedNotice;

  async function handleTestConnection() {
    setTestingKey(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/account/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: apiKeyInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setTestResult({
          ok: true,
          message: data.message || "Connected",
        });
      } else {
        setTestResult({
          ok: false,
          message: data.error || "Connection failed",
        });
      }
    } catch {
      setTestResult({
        ok: false,
        message: "Failed to reach test endpoint",
      });
    } finally {
      setTestingKey(false);
    }
  }

  function addTargetRole() {
    const trimmed = roleInput.trim();
    if (!trimmed) return;
    if (!form.targetRoles.some((r) => r.toLowerCase() === trimmed.toLowerCase())) {
      setForm((prev) => ({
        ...prev,
        targetRoles: [...prev.targetRoles, trimmed],
      }));
    }
    setRoleInput("");
  }

  function removeTargetRole(role: string) {
    setForm((prev) => ({
      ...prev,
      targetRoles: prev.targetRoles.filter((r) => r !== role),
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          googleApiKey: apiKeyInput.trim() || undefined,
          removeGoogleApiKey: removeApiKey || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save account details");
      }
      if (data.account) {
        setForm(data.account);
        setInitialForm(data.account);
        setApiKeyInput("");
        setRemoveApiKey(false);
        onSaved?.(data.account.name || "");
      }
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div
      className="animate-sheet-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Account & Job Preferences"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-responsive-sheet flex max-h-[92dvh] w-full max-w-full min-w-0 flex-col overflow-hidden rounded-t-3xl rounded-b-none border border-black/8 bg-white shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:max-h-[88vh] sm:max-w-2xl sm:rounded-3xl"
      >
        {/* iOS Sheet Grabber (Mobile) */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-black/15" />
        </div>

        {/* Top Bar with Toggler & Close */}
        <div className="flex min-w-0 flex-col-reverse gap-2.5 border-b border-black/8 px-4 pt-2 pb-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-4">
          <div className="grid w-full min-w-0 grid-cols-4 gap-1 rounded-full bg-black/5 p-1 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab("about")}
              className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] sm:px-3.5 sm:text-xs ${
                activeTab === "about"
                  ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                  : "text-[#6e6e73] hover:text-[#1d1d1f]"
              }`}
            >
              <User className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">About</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("preferences")}
              className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] sm:px-3.5 sm:text-xs ${
                activeTab === "preferences"
                  ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                  : "text-[#6e6e73] hover:text-[#1d1d1f]"
              }`}
            >
              <Briefcase className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Prefs</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("resumes")}
              className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] sm:px-3.5 sm:text-xs ${
                activeTab === "resumes"
                  ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                  : "text-[#6e6e73] hover:text-[#1d1d1f]"
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Resumes</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("apiKey")}
              className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] sm:px-3.5 sm:text-xs ${
                activeTab === "apiKey"
                  ? "scale-[1.02] bg-white text-[#1d1d1f] shadow-2xs"
                  : "text-[#6e6e73] hover:text-[#1d1d1f]"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">API Key</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
            <span className="text-xs font-semibold text-[#1d1d1f] sm:hidden">
              Account
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account dialog"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/5 text-[#6e6e73] transition hover:bg-black/10 hover:text-[#1d1d1f]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Form Body with Smooth Bouncy Height Transition */}
        <form onSubmit={handleSave} className="flex min-w-0 flex-col overflow-hidden">
          <div
            style={{
              height: bodyHeight !== null ? `${bodyHeight}px` : "auto",
              transition: "height 440ms cubic-bezier(0.34, 1.56, 0.64, 1)",
            }}
            className="min-w-0 overflow-x-hidden overflow-y-auto"
          >
            <div ref={contentRef} className="min-w-0 space-y-4 px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
            {error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            {loading ? (
              <div className="flex h-56 items-center justify-center text-xs text-[#6e6e73]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading your account details...
              </div>
            ) : activeTab === "resumes" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/8 bg-[#f9fafb] p-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#1d1d1f]">
                      Resume Versions
                    </p>
                    <p className="mt-0.5 text-[#6e6e73]">
                      Select which resume to use for job analysis or upload a
                      new PDF.
                    </p>
                  </div>
                  <div>
                    <input
                      ref={resumeInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleResumeUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingResume}
                      onClick={() => resumeInputRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#7ce832] bg-[#8bf442] px-4 py-2 text-xs font-semibold text-[#111827] shadow-2xs transition hover:bg-[#7ee934] disabled:opacity-60"
                    >
                      {uploadingResume ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Scanning...
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-3.5 w-3.5" />
                          Upload New Resume
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {resumeError && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                    {resumeError}
                  </div>
                )}

                {resumes.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6e6e73]">
                    No resumes uploaded yet. Upload a PDF above to get started.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {resumes.map((res) => {
                      const isSelected = activeResume?.id === res.id;
                      return (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => setActiveResume(res)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-xs transition ${
                            isSelected
                              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                              : "border-black/8 bg-white text-[#1d1d1f] hover:bg-[#f5f5f7]"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <FileText
                              className={`h-4 w-4 shrink-0 ${
                                isSelected
                                  ? "text-emerald-600"
                                  : "text-[#6e6e73]"
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-semibold">
                                {res.fileName}
                              </p>
                              <p className="text-[11px] text-[#6e6e73]">
                                Uploaded{" "}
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
                          </div>
                          {isSelected && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                              <Check className="h-3 w-3" />
                              Active
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : activeTab === "apiKey" ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-black/8 bg-[#f9fafb] p-4 text-xs text-[#6e6e73]">
                  <div className="flex items-center gap-2 font-semibold text-[#1d1d1f]">
                    <ShieldCheck className="h-4 w-4 text-[#4ca812]" />
                    Google AI Studio API Key (AES-256-GCM Encrypted)
                  </div>
                  <p className="mt-1.5 leading-relaxed">
                    By default, new accounts include{" "}
                    <span className="font-semibold text-[#1d1d1f]">
                      2 free job analyses
                    </span>{" "}
                    (
                    {form.hasGoogleApiKey
                      ? "personal key active"
                      : `${form.freeAnalysesRemaining} of ${form.freeAnalysesLimit} remaining`}
                    ). Add your own Google AI Studio key for unlimited
                    analytics and chat on your own quota.
                  </p>
                </div>

                {form.hasGoogleApiKey && !removeApiKey && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-emerald-900">
                        Personal API key saved
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-emerald-700">
                        {form.maskedGoogleApiKey}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRemoveApiKey(true);
                        setTestResult(null);
                      }}
                      className="cursor-pointer rounded-full border border-rose-200 bg-white px-3 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50"
                    >
                      Remove Key
                    </button>
                  </div>
                )}

                {removeApiKey && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                    <span>
                      Your saved API key will be removed when you click Save
                      Changes.
                    </span>
                    <button
                      type="button"
                      onClick={() => setRemoveApiKey(false)}
                      className="cursor-pointer font-semibold underline"
                    >
                      Undo
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    {form.hasGoogleApiKey && !removeApiKey
                      ? "Replace Google AI Studio API Key"
                      : "Google AI Studio API Key"}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[220px] flex-1">
                      <input
                        type={showApiKey ? "text" : "password"}
                        value={apiKeyInput}
                        onChange={(e) => {
                          setApiKeyInput(e.target.value);
                          setTestResult(null);
                          if (removeApiKey) setRemoveApiKey(false);
                        }}
                        placeholder="Paste your Google AI Studio API key (AIza...)"
                        className="w-full rounded-xl border border-black/10 bg-white py-2.5 pr-10 pl-3.5 font-mono text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((prev) => !prev)}
                        aria-label={showApiKey ? "Hide API key" : "Show API key"}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#6e6e73] hover:text-[#1d1d1f]"
                      >
                        {showApiKey ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={
                        testingKey ||
                        (!apiKeyInput.trim() &&
                          (!form.hasGoogleApiKey || removeApiKey))
                      }
                      onClick={handleTestConnection}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-semibold text-[#1d1d1f] transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {testingKey ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Testing...
                        </>
                      ) : (
                        "Test Connection"
                      )}
                    </button>
                  </div>
                </div>

                {testResult && (
                  <div
                    className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
                      testResult.ok
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                  >
                    {testResult.ok ? (
                      <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <span>{testResult.message}</span>
                  </div>
                )}
              </div>
            ) : activeTab === "about" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    disabled
                    className="w-full rounded-xl border border-black/8 bg-black/5 px-3.5 py-2.5 text-xs text-[#6e6e73]"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Professional Headline
                  </label>
                  <input
                    type="text"
                    value={form.headline}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, headline: e.target.value }))
                    }
                    placeholder="e.g. Senior Full-Stack Software Engineer"
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Current Location
                  </label>
                  <input
                    type="text"
                    value={form.currentLocation}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        currentLocation: e.target.value,
                      }))
                    }
                    placeholder="e.g. Bengaluru, India"
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Years of Experience
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={form.yearsExperience}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        yearsExperience: e.target.value,
                      }))
                    }
                    placeholder="e.g. 4"
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    value={form.linkedinUrl}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        linkedinUrl: e.target.value,
                      }))
                    }
                    placeholder="https://linkedin.com/in/..."
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    GitHub URL
                  </label>
                  <input
                    type="url"
                    value={form.githubUrl}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        githubUrl: e.target.value,
                      }))
                    }
                    placeholder="https://github.com/..."
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Portfolio / Website
                  </label>
                  <input
                    type="url"
                    value={form.portfolioUrl}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        portfolioUrl: e.target.value,
                      }))
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    About / Summary
                  </label>
                  <textarea
                    rows={3}
                    value={form.bio}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, bio: e.target.value }))
                    }
                    placeholder="Brief overview of your background, strengths, and career focus..."
                    className="w-full resize-none rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs leading-relaxed text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-black/8 pt-3 sm:col-span-2">
                  <div>
                    <p className="text-xs font-medium text-[#1d1d1f]">Session</p>
                    <p className="text-[11px] text-[#6e6e73]">
                      Sign out of your JobLens account on this device
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/" })}
                    title="Sign out"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/70 px-3.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-100"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Target Roles
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={roleInput}
                      onChange={(e) => setRoleInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addTargetRole();
                        }
                      }}
                      placeholder="Type a role (e.g. Backend Engineer) and press Enter"
                      className="flex-1 rounded-xl border border-black/10 bg-white/80 px-3.5 py-2 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addTargetRole}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-medium text-[#1d1d1f] transition hover:bg-black/5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                  {form.targetRoles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {form.targetRoles.map((role) => (
                        <span
                          key={role}
                          className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white/90 py-1 pr-2 pl-3 text-xs font-medium text-[#1d1d1f]"
                        >
                          {role}
                          <button
                            type="button"
                            onClick={() => removeTargetRole(role)}
                            className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-[#6e6e73] hover:bg-rose-100 hover:text-rose-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                      Work Mode
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {WORK_MODES.map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, workMode: mode }))
                          }
                          className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                            form.workMode === mode
                              ? "border-[#7ce832] bg-[#8bf442] text-[#111827]"
                              : "border-black/10 bg-white/80 text-[#6e6e73] hover:text-[#1d1d1f]"
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                      Employment Type
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {EMPLOYMENT_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, employmentType: type }))
                          }
                          className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                            form.employmentType === type
                              ? "border-[#7ce832] bg-[#8bf442] text-[#111827]"
                              : "border-black/10 bg-white/80 text-[#6e6e73] hover:text-[#1d1d1f]"
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Preferred Locations
                  </label>
                  <input
                    type="text"
                    value={form.preferredLocations}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        preferredLocations: e.target.value,
                      }))
                    }
                    placeholder="e.g. Bengaluru, London, Remote"
                    className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                      Expected Compensation
                    </label>
                    <input
                      type="text"
                      value={form.expectedSalary}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          expectedSalary: e.target.value,
                        }))
                      }
                      placeholder="e.g. ₹35L - ₹45L or $140k+"
                      className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                      Notice Period / Availability
                    </label>
                    <input
                      type="text"
                      value={form.noticePeriod}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          noticePeriod: e.target.value,
                        }))
                      }
                      placeholder="e.g. Immediate / 30 days"
                      className="w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-black/8 bg-white/70 px-4 py-3 text-xs font-medium text-[#1d1d1f]">
                    <span>Willing to relocate</span>
                    <input
                      type="checkbox"
                      checked={form.willingToRelocate}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          willingToRelocate: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#4ca812]"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-black/8 bg-white/70 px-4 py-3 text-xs font-medium text-[#1d1d1f]">
                    <span>Requires visa sponsorship</span>
                    <input
                      type="checkbox"
                      checked={form.visaSponsorship}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          visaSponsorship: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#4ca812]"
                    />
                  </label>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* Footer (only shown when changes are made or right after saving) */}
          {showFooter && (
            <div className="flex items-center justify-between gap-3 border-t border-black/8 px-6 py-4">
              <div className="text-xs font-medium text-emerald-700">
                {savedNotice && !isDirty && (
                  <span className="inline-flex items-center gap-1">
                    <Check className="h-3.5 w-3.5" />
                    Account details saved
                  </span>
                )}
              </div>

              {isDirty && (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-medium text-[#1d1d1f] transition hover:bg-black/5"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving || loading}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#7ce832] bg-[#8bf442] px-5 py-2 text-xs font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.35)] transition hover:bg-[#7ee934] disabled:opacity-50"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Save Changes
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>,
    document.body
  );
}

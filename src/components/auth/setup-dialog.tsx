"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import type { AccountPayload } from "@/app/api/account/route";

interface SetupDialogProps {
  open: boolean;
  initialStep?: "auth" | "profile" | "apiKey";
  onClose: () => void;
  onComplete: () => void;
}

const WORK_MODES = ["Any", "Remote", "Hybrid", "On-site"] as const;
const EMPLOYMENT_TYPES = [
  "Full-time",
  "Contract",
  "Part-time",
  "Internship",
] as const;

function GitHubIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

export function SetupDialog({
  open,
  initialStep = "auth",
  onClose,
  onComplete,
}: SetupDialogProps) {
  const router = useRouter();

  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<"auth" | "profile" | "apiKey">(initialStep);
  const [githubRedirecting, setGithubRedirecting] = useState(false);

  // Profile completion state (Step 2)
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [syncedFields, setSyncedFields] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [currentLocation, setCurrentLocation] = useState("");
  const [bio, setBio] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [headline, setHeadline] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [workMode, setWorkMode] = useState("Any");
  const [employmentType, setEmploymentType] = useState("Full-time");
  const [phone, setPhone] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");

  // API key step state (Step 3)
  const [freeRemaining, setFreeRemaining] = useState(2);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);

  // Bouncy height animation (matches AccountDialog)
  const [bodyHeight, setBodyHeight] = useState<number | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setStep(initialStep);
    setProfileError(null);
    setApiKeyError(null);
    setTestResult(null);

    if (initialStep === "profile" || initialStep === "apiKey") {
      setLoadingProfile(true);
      fetch("/api/account")
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { account?: AccountPayload } | null) => {
          const acct = data?.account;
          if (!acct) return;
          setSyncedFields(acct.githubSyncedFields ?? []);
          setName(acct.name || "");
          setEmail(acct.email || "");
          setGithubUrl(acct.githubUrl || "");
          setCurrentLocation(acct.currentLocation || "");
          setBio(acct.bio || "");
          setPortfolioUrl(acct.portfolioUrl || "");
          setHeadline(acct.headline || "");
          setYearsExperience(acct.yearsExperience || "");
          setWorkMode(acct.workMode || "Any");
          setEmploymentType(acct.employmentType || "Full-time");
          setPhone(acct.phone || "");
          setLinkedinUrl(acct.linkedinUrl || "");
          setFreeRemaining(acct.freeAnalysesRemaining ?? 2);

          if (acct.onboardingCompleted && acct.hasGoogleApiKey) {
            onComplete();
          } else if (acct.onboardingCompleted && !acct.hasGoogleApiKey) {
            setStep("apiKey");
          }
        })
        .catch(() => null)
        .finally(() => setLoadingProfile(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialStep]);

  useEffect(() => {
    if (!open || !contentRef.current) return;
    const el = contentRef.current;
    const updateHeight = () => {
      const maxAllowed = Math.round(window.innerHeight * 0.78);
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
  }, [
    open,
    step,
    loadingProfile,
    profileError,
    apiKeyError,
    testResult,
    savingProfile,
    savingKey,
  ]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") handleClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step]);

  if (!open || !mounted) return null;

  const isSynced = (field: string) => syncedFields.includes(field);

  function handleClose() {
    if (step !== "auth") {
      router.refresh();
    }
    onClose();
  }

  async function handleGitHubLogin() {
    setGithubRedirecting(true);
    await signIn("github", { callbackUrl: "/?setup=1" });
  }

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);

    if (!name.trim()) {
      setProfileError("Full name is required.");
      return;
    }
    if (!headline.trim()) {
      setProfileError("Please enter your current role or headline.");
      return;
    }
    if (!currentLocation.trim()) {
      setProfileError("Please enter your current location.");
      return;
    }

    setSavingProfile(true);
    try {
      const payload: Partial<AccountPayload> = {
        onboardingCompleted: true,
        headline: headline.trim(),
        yearsExperience: yearsExperience.trim(),
        workMode,
        employmentType,
        phone: phone.trim(),
        linkedinUrl: linkedinUrl.trim(),
      };

      // Only send fields that were not locked/synced from GitHub
      if (!isSynced("name")) payload.name = name.trim();
      if (!isSynced("currentLocation"))
        payload.currentLocation = currentLocation.trim();
      if (!isSynced("bio")) payload.bio = bio.trim();
      if (!isSynced("portfolioUrl")) payload.portfolioUrl = portfolioUrl.trim();
      if (!isSynced("githubUrl")) payload.githubUrl = githubUrl.trim();

      const res = await fetch("/api/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save profile details");
      }

      const acct = data.account as AccountPayload | undefined;
      if (acct?.hasGoogleApiKey) {
        onComplete();
        return;
      }

      setFreeRemaining(acct?.freeAnalysesRemaining ?? 2);
      setStep("apiKey");
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Failed to save profile details"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleTestConnection() {
    if (!apiKeyInput.trim()) return;
    setTestingKey(true);
    setTestResult(null);
    setApiKeyError(null);
    try {
      const res = await fetch("/api/account/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: apiKeyInput.trim() }),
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
        message: "Failed to test API key connection",
      });
    } finally {
      setTestingKey(false);
    }
  }

  async function handleSaveKeyAndContinue(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setApiKeyError("Please paste your Google AI Studio API key to save.");
      return;
    }

    setSavingKey(true);
    setApiKeyError(null);
    try {
      if (!testResult?.ok) {
        const testRes = await fetch("/api/account/test-key", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ apiKey: trimmed }),
        });
        const testData = await testRes.json();
        if (!testData.ok) {
          setTestResult({
            ok: false,
            message: testData.error || "Invalid API key",
          });
          setSavingKey(false);
          return;
        }
        setTestResult({
          ok: true,
          message: testData.message || "Connected",
        });
      }

      const res = await fetch("/api/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ googleApiKey: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save API key");
      }

      onComplete();
    } catch (err) {
      setApiKeyError(
        err instanceof Error ? err.message : "Failed to save API key"
      );
    } finally {
      setSavingKey(false);
    }
  }

  function renderSyncedBadge() {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-medium text-[#6e6e73]">
        <Lock className="h-2.5 w-2.5" />
        GitHub
      </span>
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="JobLens Setup"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-black/8 bg-white shadow-[0_24px_80px_rgba(0,0,0,0.18)]"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-black/8 px-6 py-4">
          {step === "auth" ? (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1d1d1f] text-white">
                <GitHubIcon className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#1d1d1f]">
                  Sign in to JobLens
                </h2>
                <p className="text-[11px] text-[#6e6e73]">
                  Quick &amp; secure setup with GitHub
                </p>
              </div>
            </div>
          ) : step === "profile" ? (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#8bf442]/20 text-[#3c8c0a]">
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#1d1d1f]">
                  Complete Your Profile
                </h2>
                <p className="text-[11px] text-[#6e6e73]">
                  GitHub details are locked · Fill the remaining fields to
                  continue
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#8bf442]/20 text-[#3c8c0a]">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#1d1d1f]">
                  Connect Your API Key
                </h2>
                <p className="text-[11px] text-[#6e6e73]">
                  Optional now · 2 free job analyses included
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close setup dialog"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/5 text-[#6e6e73] transition hover:bg-black/10 hover:text-[#1d1d1f]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Smooth Bouncy Height Body */}
        <div
          style={{
            height: bodyHeight !== null ? `${bodyHeight}px` : "auto",
            transition: "height 440ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
          className="overflow-y-auto"
        >
          <div ref={contentRef} className="space-y-4 px-6 py-5">
            {step === "auth" ? (
              <div className="space-y-5 py-2">
                <div className="space-y-1.5 text-center">
                  <h3 className="text-xl font-semibold tracking-tight text-[#1d1d1f]">
                    Get started with GitHub
                  </h3>
                  <p className="mx-auto max-w-sm text-xs leading-relaxed text-[#6e6e73]">
                    We&apos;ll automatically import your basic profile details
                    from GitHub. Includes{" "}
                    <span className="font-semibold text-[#1d1d1f]">
                      2 free AI job analyses
                    </span>{" "}
                    by default.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={githubRedirecting}
                  onClick={handleGitHubLogin}
                  className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-[#1d1d1f] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.16)] transition hover:bg-black/85 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {githubRedirecting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Redirecting to GitHub...
                    </>
                  ) : (
                    <>
                      <GitHubIcon className="h-4 w-4" />
                      Continue with GitHub
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            ) : step === "profile" ? (
              loadingProfile ? (
                <div className="flex h-48 items-center justify-center text-xs text-[#6e6e73]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading your GitHub profile...
                </div>
              ) : (
                <form onSubmit={handleProfileSubmit} className="space-y-4">
                  {profileError && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                      {profileError}
                    </div>
                  )}

                  {/* Synced / Locked Fields from GitHub */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[#1d1d1f]">
                          Full Name {!isSynced("name") && "*"}
                        </label>
                        {isSynced("name") && renderSyncedBadge()}
                      </div>
                      <input
                        type="text"
                        required
                        readOnly={isSynced("name")}
                        disabled={isSynced("name")}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        className={`w-full rounded-xl border px-3 py-2 text-xs ${
                          isSynced("name")
                            ? "cursor-not-allowed border-black/8 bg-[#f5f5f7] text-[#6e6e73]"
                            : "border-black/10 bg-white text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                        }`}
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[#1d1d1f]">
                          Email
                        </label>
                        {renderSyncedBadge()}
                      </div>
                      <input
                        type="email"
                        readOnly
                        disabled
                        value={email}
                        className="w-full cursor-not-allowed rounded-xl border border-black/8 bg-[#f5f5f7] px-3 py-2 text-xs text-[#6e6e73]"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[#1d1d1f]">
                          GitHub Profile
                        </label>
                        {isSynced("githubUrl") && renderSyncedBadge()}
                      </div>
                      <input
                        type="url"
                        readOnly={isSynced("githubUrl")}
                        disabled={isSynced("githubUrl")}
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                        placeholder="https://github.com/username"
                        className={`w-full rounded-xl border px-3 py-2 text-xs ${
                          isSynced("githubUrl")
                            ? "cursor-not-allowed border-black/8 bg-[#f5f5f7] text-[#6e6e73]"
                            : "border-black/10 bg-white text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                        }`}
                      />
                    </div>
                  </div>

                  {/* Remaining Required & Preference Fields */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                        Headline / Current Role *
                      </label>
                      <input
                        type="text"
                        required
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        placeholder="e.g. Full-Stack Engineer"
                        className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                        Years of Experience *
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="60"
                        required
                        value={yearsExperience}
                        onChange={(e) => setYearsExperience(e.target.value)}
                        placeholder="e.g. 3"
                        className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[#1d1d1f]">
                          Current Location {!isSynced("currentLocation") && "*"}
                        </label>
                        {isSynced("currentLocation") && renderSyncedBadge()}
                      </div>
                      <input
                        type="text"
                        required
                        readOnly={isSynced("currentLocation")}
                        disabled={isSynced("currentLocation")}
                        value={currentLocation}
                        onChange={(e) => setCurrentLocation(e.target.value)}
                        placeholder="e.g. Bengaluru, India"
                        className={`w-full rounded-xl border px-3 py-2 text-xs ${
                          isSynced("currentLocation")
                            ? "cursor-not-allowed border-black/8 bg-[#f5f5f7] text-[#6e6e73]"
                            : "border-black/10 bg-white text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                        }`}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                        Phone (optional)
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                        Work Mode
                      </label>
                      <select
                        value={workMode}
                        onChange={(e) => setWorkMode(e.target.value)}
                        className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                      >
                        {WORK_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                        Employment Type
                      </label>
                      <select
                        value={employmentType}
                        onChange={(e) => setEmploymentType(e.target.value)}
                        className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                      >
                        {EMPLOYMENT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                        LinkedIn URL (optional)
                      </label>
                      <input
                        type="url"
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        placeholder="https://linkedin.com/in/username"
                        className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[#1d1d1f]">
                          Bio / Summary {!isSynced("bio") && "(optional)"}
                        </label>
                        {isSynced("bio") && renderSyncedBadge()}
                      </div>
                      <textarea
                        rows={2}
                        readOnly={isSynced("bio")}
                        disabled={isSynced("bio")}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="Short professional summary..."
                        className={`w-full resize-none rounded-xl border px-3 py-2 text-xs ${
                          isSynced("bio")
                            ? "cursor-not-allowed border-black/8 bg-[#f5f5f7] text-[#6e6e73]"
                            : "border-black/10 bg-white text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                        }`}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#7ce832] bg-[#8bf442] px-5 py-3 text-sm font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.3)] transition hover:bg-[#7ee934] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingProfile ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving profile...
                      </>
                    ) : (
                      <>
                        Save &amp; Continue
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handleSaveKeyAndContinue} className="space-y-4">
                {/* Free Trial Callout */}
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                    {freeRemaining > 0
                      ? `${freeRemaining} of 2 Free Job Analyses Included`
                      : "Free Trial Used (0 of 2 Remaining)"}
                  </div>
                  <p className="mt-1 leading-relaxed text-emerald-800">
                    {freeRemaining > 0
                      ? "By default, you get 2 free job analyses included. Add your own free Google AI Studio key below for unlimited analyses, or continue with your free trial."
                      : "You have used all 2 free job analyses. Please add your own free Google AI Studio API key below to continue."}
                  </p>
                </div>

                {apiKeyError && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                    {apiKeyError}
                  </div>
                )}

                {/* API Key Input + Test Connection */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-[#1d1d1f]">
                    Google AI Studio API Key
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[200px] flex-1">
                      <input
                        type={showKey ? "text" : "password"}
                        value={apiKeyInput}
                        onChange={(e) => {
                          setApiKeyInput(e.target.value);
                          setTestResult(null);
                          setApiKeyError(null);
                        }}
                        placeholder="Paste your API key (AIza...)"
                        className="w-full rounded-xl border border-black/10 bg-white py-2.5 pr-10 pl-3.5 font-mono text-xs text-[#1d1d1f] focus:border-[#7ce832] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((prev) => !prev)}
                        aria-label={showKey ? "Hide API key" : "Show API key"}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#6e6e73] hover:text-[#1d1d1f]"
                      >
                        {showKey ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={testingKey || !apiKeyInput.trim()}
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
                    className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-medium ${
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

                {/* Steps to Get API Key */}
                <div className="rounded-2xl border border-black/8 bg-[#f9fafb] p-4 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[#1d1d1f]">
                    <ShieldCheck className="h-4 w-4 text-[#4ca812]" />
                    How to get your free Google AI Studio API key
                  </div>
                  <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-[#6e6e73]">
                    <li>
                      Open{" "}
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-[#4ca812] hover:underline"
                      >
                        Google AI Studio
                        <ExternalLink className="h-3 w-3" />
                      </a>{" "}
                      and sign in with your Google account.
                    </li>
                    <li>
                      Click{" "}
                      <span className="font-semibold text-[#1d1d1f]">
                        Create API key
                      </span>{" "}
                      and choose an existing or new Google Cloud project.
                    </li>
                    <li>
                      Copy the generated key (
                      <code className="rounded bg-black/5 px-1">AIza...</code>),
                      paste it above, and click{" "}
                      <span className="font-semibold text-[#1d1d1f]">
                        Test Connection
                      </span>
                      .
                    </li>
                  </ol>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingKey || !apiKeyInput.trim()}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#7ce832] bg-[#8bf442] px-5 py-3 text-sm font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.3)] transition hover:bg-[#7ee934] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingKey ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Verifying &amp; Saving...
                      </>
                    ) : (
                      "Save API Key & Continue"
                    )}
                  </button>

                  {freeRemaining > 0 && (
                    <button
                      type="button"
                      onClick={onComplete}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-black/10 bg-white px-5 py-2.5 text-xs font-semibold text-[#1d1d1f] transition hover:bg-black/5"
                    >
                      Continue with {freeRemaining} free{" "}
                      {freeRemaining === 1 ? "analysis" : "analyses"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

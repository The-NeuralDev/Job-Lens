"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";

interface ApiKeyRequiredDialogProps {
  open: boolean;
  onSuccess: () => void;
}

export function ApiKeyRequiredDialog({
  open,
  onSuccess,
}: ApiKeyRequiredDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setTestResult(null);
  }, [open]);

  if (!open || !mounted) return null;

  async function handleTestConnection() {
    if (!apiKeyInput.trim()) return;
    setTesting(true);
    setTestResult(null);
    setError(null);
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
      setTesting(false);
    }
  }

  async function handleSaveAndContinue(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setError("Please paste your Google AI Studio API key to continue.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      // Verify key if not already verified in this session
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
          setSaving(false);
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

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save API key");
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Google AI Studio API Key Required"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-black/8 bg-white shadow-[0_24px_80px_rgba(0,0,0,0.18)]">
        {/* Header */}
        <div className="border-b border-black/8 px-6 py-5">
          <h2 className="text-base font-semibold text-[#1d1d1f]">
            Connect Google AI Studio API Key
          </h2>
          <p className="mt-0.5 text-xs text-[#6e6e73]">
            Your 2 free job analyses are used up. Add your own free Google AI
            Studio key to continue (stored encrypted in your profile).
          </p>
        </div>

        <form onSubmit={handleSaveAndContinue} className="space-y-4 px-6 py-5">
          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {error}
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
                    setError(null);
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
                disabled={testing || !apiKeyInput.trim()}
                onClick={handleTestConnection}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-semibold text-[#1d1d1f] transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {testing ? (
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

          {/* Connection Status */}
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
                Click <span className="font-semibold text-[#1d1d1f]">Create API key</span>{" "}
                and choose an existing or new Google Cloud project.
              </li>
              <li>
                Copy the generated key (<code className="rounded bg-black/5 px-1">AIza...</code>),
                paste it above, and click{" "}
                <span className="font-semibold text-[#1d1d1f]">Test Connection</span>.
              </li>
            </ol>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving || !apiKeyInput.trim()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#7ce832] bg-[#8bf442] px-6 py-2.5 text-xs font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.35)] transition hover:bg-[#7ee934] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save &amp; Continue to Analytics
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

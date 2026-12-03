"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, MapPin, Play } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { ApiKeyRequiredDialog } from "@/components/account/api-key-required-dialog";

const ROLES = [
  "Data Entry Specialist",
  "Civil Engineer",
  "UI/UX Designer",
  "Web Developer",
  "Brand Designer",
  "Bank Consultant",
  "Webflow Specialist",
  "AI Engineer",
  "Product Manager",
];

const LOCATIONS = [
  "Nagasaki, Japan",
  "München, Germany",
  "London, United Kingdom",
  "Bengaluru, India",
  "Toronto, Canada",
  "Paris, France",
  "Madeira, Portugal",
  "Buenos Aires, Argentina",
  "San Francisco, USA",
];

const SCAN_MESSAGES = [
  "Uploading & scanning your resume...",
  "Extracting skills & experience...",
  "Building your candidate profile...",
];

function getCircularOffset(index: number, active: number, length: number): number {
  let diff = index - active;
  const half = Math.floor(length / 2);
  if (diff > half) diff -= length;
  if (diff < -half) diff += length;
  return diff;
}

function DraggableLiquidLens() {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [pulsing, setPulsing] = useState(false);
  const startRef = useRef({ x: 0, y: 0 });

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = {
      x: e.clientX - offset.x,
      y: e.clientY - offset.y,
    };
    setDragging(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    setOffset({
      x: e.clientX - startRef.current.x,
      y: e.clientY - startRef.current.y,
    });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    setOffset({ x: 0, y: 0 });
  }

  function handleMouseEnter() {
    if (dragging) return;
    setPulsing(false);
    requestAnimationFrame(() => setPulsing(true));
  }

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onMouseEnter={handleMouseEnter}
      title="Drag me around"
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${
          dragging ? 1.08 : 1
        })`,
        transition: dragging
          ? "none"
          : "transform 650ms cubic-bezier(0.34, 1.56, 0.64, 1)",
      }}
      className={`absolute -top-10 -right-10 z-30 flex h-32 w-32 touch-none items-center justify-center rounded-full select-none sm:-top-11 sm:-right-12 sm:h-36 sm:w-36 ${
        dragging ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      {/* Outer Liquid Glass Translucent Rim */}
      <div
        onAnimationEnd={() => setPulsing(false)}
        className={`relative flex h-full w-full items-center justify-center rounded-full border border-white/85 shadow-[0_16px_38px_rgba(0,0,0,0.14),inset_0_2px_8px_rgba(255,255,255,0.9),inset_0_-5px_12px_rgba(56,189,248,0.24)] ${
          pulsing ? "animate-lens-pulse" : ""
        }`}
        style={{
          background:
            "radial-gradient(circle at 28% 25%, rgba(255,255,255,0.58) 0%, rgba(186,230,253,0.18) 45%, rgba(244,114,182,0.14) 80%, rgba(255,255,255,0.32) 100%)",
          backdropFilter: "blur(3px) contrast(1.06) brightness(1.04)",
          WebkitBackdropFilter: "blur(3px) contrast(1.06) brightness(1.04)",
        }}
      >
        {/* Specular Liquid Highlight */}
        <div className="pointer-events-none absolute top-2.5 left-5 h-5 w-12 -rotate-25 rounded-full bg-white/75 blur-[1px]" />

        {/* Thicker Hollow Anodized Lens Ring with Truly Transparent Center */}
        <div
          className="flex h-22 w-22 items-center justify-center rounded-full border-[18px] border-[#1d1d1f]/90 bg-transparent shadow-[0_4px_14px_rgba(0,0,0,0.28),inset_0_2px_6px_rgba(0,0,0,0.22)] sm:h-25 sm:w-25 sm:border-[20px]"
          style={{
            background:
              "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.25), rgba(56,189,248,0.06) 60%, rgba(255,255,255,0.02) 100%)",
            backdropFilter: "blur(0.5px) contrast(1.12) brightness(1.04)",
            WebkitBackdropFilter: "blur(0.5px) contrast(1.12) brightness(1.04)",
          }}
        />
      </div>
    </div>
  );
}

const ITEM_HEIGHT = 36;

export function HeroShowcase({ isSignedIn = false }: { isSignedIn?: boolean }) {
  const router = useRouter();
  const setActiveResume = useAppStore((s) => s.setActiveResume);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeIndex, setActiveIndex] = useState(3);
  const [uploadState, setUploadState] = useState<
    "idle" | "uploading" | "done" | "transitioning"
  >("idle");
  const [scanMsgIndex, setScanMsgIndex] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ROLES.length);
    }, 2600);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (uploadState !== "uploading") return;
    const timer = setInterval(() => {
      setScanMsgIndex((prev) => (prev + 1) % SCAN_MESSAGES.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [uploadState]);

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);

    if (
      !file.name.toLowerCase().endsWith(".pdf") &&
      file.type !== "application/pdf"
    ) {
      setUploadError(
        "Only PDF files are accepted. Please upload a proper resume PDF."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError(
        "File size exceeds the 5MB limit. Please upload a smaller resume PDF."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setScanMsgIndex(0);
    setUploadState("uploading");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to process resume");
      }

      setActiveResume(data.resume);
      setUploadState("done");

      const acctRes = await fetch("/api/account").catch(() => null);
      const acctData = acctRes?.ok ? await acctRes.json().catch(() => null) : null;
      const hasKey = Boolean(acctData?.account?.hasGoogleApiKey);

      if (!hasKey) {
        setTimeout(() => {
          setShowApiKeyDialog(true);
        }, 500);
        return;
      }

      setTimeout(() => {
        setUploadState("transitioning");
        setTimeout(() => {
          router.replace("/dashboard/analyze");
        }, 420);
      }, 650);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload resume"
      );
      setUploadState("idle");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <section
      className={`relative mx-auto flex min-h-[calc(100vh-76px)] max-w-6xl items-center justify-center px-6 py-12 transition-all duration-500 ease-out ${
        uploadState === "transitioning"
          ? "scale-[0.97] opacity-0"
          : "scale-100 opacity-100"
      }`}
    >
      <div className="grid w-full items-center gap-8 lg:grid-cols-12">
        {/* Left Smooth Scrolling Role Wheel */}
        <div
          className="relative hidden h-[252px] overflow-hidden lg:col-span-3 lg:block"
          style={{
            maskImage:
              "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)",
          }}
        >
          {ROLES.map((role, idx) => {
            const offset = getCircularOffset(idx, activeIndex, ROLES.length);
            const isCenter = offset === 0;
            const isWrapping = Math.abs(offset) >= 4;
            const opacity = isCenter
              ? 1
              : Math.abs(offset) === 1
                ? 0.45
                : Math.abs(offset) === 2
                  ? 0.25
                  : Math.abs(offset) === 3
                    ? 0.1
                    : 0;

            return (
              <div
                key={role}
                style={{
                  transform: `translateY(${(offset + 3) * ITEM_HEIGHT}px)`,
                  opacity,
                  transition: isWrapping
                    ? "opacity 200ms ease"
                    : "transform 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 700ms ease",
                }}
                className={`absolute top-0 left-0 flex h-9 items-center gap-2 text-sm whitespace-nowrap ${
                  isCenter
                    ? "font-semibold text-[#1d1d1f]"
                    : "font-normal text-[#6e6e73]"
                }`}
              >
                <Play
                  className={`h-2.5 w-2.5 shrink-0 fill-[#1d1d1f] text-[#1d1d1f] transition-opacity duration-500 ${
                    isCenter ? "opacity-100" : "opacity-0"
                  }`}
                />
                <span>{role}</span>
              </div>
            );
          })}
        </div>

        {/* Center Hero */}
        <div className="relative flex flex-col items-center text-center lg:col-span-6">
          <div className="relative">
            <h1 className="text-5xl leading-[0.95] font-semibold tracking-[-0.04em] text-[#1d1d1f] sm:text-6xl md:text-[68px]">
              Jobs That
              <br />
              Match You, Not
              <br />
              Other Way
              <br />
              Around
            </h1>

            <DraggableLiquidLens />
          </div>

          <p className="mt-7 max-w-xs text-sm leading-relaxed text-[#6e6e73] sm:text-base">
            Job matches, fit analytics, and tailored 2-page resumes to get hired
            faster.
          </p>

          {isSignedIn ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileSelected}
                className="hidden"
              />

              {uploadState === "idle" ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-7 inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#7ce832] bg-[#8bf442] px-7 py-3.5 text-sm font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.35)] transition hover:bg-[#7ee934] active:scale-[0.98]"
                >
                  Upload your resume
                </button>
              ) : uploadState === "uploading" ? (
                <div className="mt-7 inline-flex items-center gap-2.5 rounded-xl border border-black/10 bg-white px-6 py-3.5 text-sm font-medium text-[#1d1d1f] shadow-sm transition-all duration-300">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0071e3]" />
                  <span>{SCAN_MESSAGES[scanMsgIndex]}</span>
                </div>
              ) : (
                <div className="mt-7 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-6 py-3.5 text-sm font-medium text-emerald-700 shadow-sm transition-all duration-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Resume scanned! Opening job analyzer...</span>
                </div>
              )}

              {uploadError && (
                <div className="mt-4 flex max-w-md items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-xs font-medium text-amber-900 shadow-xs">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{uploadError}</span>
                </div>
              )}
            </>
          ) : (
            <Link
              href="/auth/register"
              className="mt-7 inline-flex items-center justify-center rounded-xl border border-[#7ce832] bg-[#8bf442] px-7 py-3.5 text-sm font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.35)] transition hover:bg-[#7ee934] active:scale-[0.98]"
            >
              Upload your resume
            </Link>
          )}
        </div>

        {/* Right Smooth Scrolling Location Wheel */}
        <div
          className="relative hidden h-[252px] overflow-hidden lg:col-span-3 lg:block"
          style={{
            maskImage:
              "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)",
          }}
        >
          {LOCATIONS.map((loc, idx) => {
            const locationActive =
              (LOCATIONS.length - (activeIndex % LOCATIONS.length)) %
              LOCATIONS.length;
            const offset = getCircularOffset(idx, locationActive, LOCATIONS.length);
            const isCenter = offset === 0;
            const isWrapping = Math.abs(offset) >= 4;
            const opacity = isCenter
              ? 1
              : Math.abs(offset) === 1
                ? 0.45
                : Math.abs(offset) === 2
                  ? 0.25
                  : Math.abs(offset) === 3
                    ? 0.1
                    : 0;

            return (
              <div
                key={loc}
                style={{
                  transform: `translateY(${(offset + 3) * ITEM_HEIGHT}px)`,
                  opacity,
                  transition: isWrapping
                    ? "opacity 200ms ease"
                    : "transform 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 700ms ease",
                }}
                className={`absolute top-0 right-0 flex h-9 items-center gap-1.5 text-sm whitespace-nowrap ${
                  isCenter
                    ? "font-semibold text-[#1d1d1f]"
                    : "font-normal text-[#6e6e73]"
                }`}
              >
                <MapPin
                  className={`h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500 transition-opacity duration-500 ${
                    isCenter ? "opacity-100" : "opacity-0"
                  }`}
                />
                <span>{loc}</span>
              </div>
            );
          })}
        </div>
      </div>

      <ApiKeyRequiredDialog
        open={showApiKeyDialog}
        onSuccess={() => {
          setShowApiKeyDialog(false);
          setUploadState("transitioning");
          setTimeout(() => {
            router.replace("/dashboard/analyze");
          }, 420);
        }}
      />
    </section>
  );
}

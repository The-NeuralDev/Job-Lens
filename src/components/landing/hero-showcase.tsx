"use client";

import { useEffect, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Loader2, MapPin, Play } from "lucide-react";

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

export function HeroShowcase({
  isSignedIn = false,
}: {
  isSignedIn?: boolean;
}) {
  const router = useRouter();

  const [activeIndex, setActiveIndex] = useState(3);
  const [transitioning, setTransitioning] = useState(false);
  const [checkingAccount, setCheckingAccount] = useState(false);
  const [hoveringCta, setHoveringCta] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ROLES.length);
    }, 2600);
    return () => clearInterval(timer);
  }, []);

  async function handleGetStarted() {
    if (!isSignedIn) {
      setCheckingAccount(true);
      await signIn("github", { callbackUrl: "/dashboard/analyze" });
      return;
    }

    setTransitioning(true);
    setTimeout(() => {
      router.replace("/dashboard/analyze");
    }, 420);
  }

  return (
    <section
      className={`relative mx-auto flex min-h-[calc(100vh-76px)] max-w-6xl items-center justify-center px-6 py-12 transition-all duration-500 ease-out ${
        transitioning ? "scale-[0.97] opacity-0" : "scale-100 opacity-100"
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

          <div
            className="relative mt-7 flex flex-col items-center"
            onMouseEnter={() => setHoveringCta(true)}
            onMouseLeave={() => setHoveringCta(false)}
          >
            <button
              type="button"
              onClick={handleGetStarted}
              disabled={checkingAccount}
              className="group liquid-bouncy-btn relative inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-[#7ce832] bg-[#8bf442] px-7 py-3.5 text-sm font-semibold text-[#111827] shadow-[0_6px_20px_rgba(139,244,66,0.35),inset_0_1px_1px_rgba(255,255,255,0.65)] hover:bg-[#7ee934] hover:shadow-[0_14px_32px_rgba(139,244,66,0.52),inset_0_1px_2px_rgba(255,255,255,0.85)] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {checkingAccount ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {isSignedIn ? "Checking setup..." : "Connecting to GitHub..."}
                  </span>
                </>
              ) : (
                <>
                  <GitHubIcon className="h-4 w-4 shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 group-hover:-rotate-6" />
                  <span>Get Started</span>
                </>
              )}
            </button>

            <p
              style={{
                transition:
                  "transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease",
              }}
              className={`pointer-events-none absolute top-full left-1/2 mt-3 w-72 -translate-x-1/2 text-center text-xs leading-relaxed text-[#6e6e73] sm:w-80 ${
                hoveringCta && !checkingAccount
                  ? "translate-y-0 scale-100 opacity-100"
                  : "-translate-y-2 scale-95 opacity-0"
              }`}
            >
              We&apos;ll automatically import your basic profile details from
              GitHub. Includes{" "}
              <span className="font-semibold text-[#1d1d1f]">
                2 free AI job analyses
              </span>{" "}
              by default.
            </p>
          </div>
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
    </section>
  );
}

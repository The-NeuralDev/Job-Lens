import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret, maskApiKey } from "@/lib/crypto";
import { FREE_JOB_ANALYSES_LIMIT } from "@/lib/gemini";
import type { ParsedResume } from "@/types/resume";

export interface AnalyzePreferences {
  sortBy: "recent" | "score" | "company";
  favoritesOnly: boolean;
  fitGrades: string[];
  visaRisk: "all" | "low" | "medium" | "high";
  minScore: number;
  searchQuery: string;
}

const DEFAULT_ANALYZE_PREFERENCES: AnalyzePreferences = {
  sortBy: "recent",
  favoritesOnly: false,
  fitGrades: [],
  visaRisk: "all",
  minScore: 0,
  searchQuery: "",
};

function sanitizeAnalyzePreferences(raw: unknown): AnalyzePreferences {
  if (!raw || typeof raw !== "object") return DEFAULT_ANALYZE_PREFERENCES;
  const obj = raw as Record<string, unknown>;
  const sortBy =
    obj.sortBy === "score" || obj.sortBy === "company" ? obj.sortBy : "recent";
  const visaRisk =
    obj.visaRisk === "low" ||
    obj.visaRisk === "medium" ||
    obj.visaRisk === "high"
      ? obj.visaRisk
      : "all";
  const fitGrades = Array.isArray(obj.fitGrades)
    ? obj.fitGrades.filter(
        (g): g is string =>
          typeof g === "string" && ["A", "B", "C", "D"].includes(g)
      )
    : [];
  const minScore =
    typeof obj.minScore === "number" &&
    [0, 50, 70, 80].includes(obj.minScore)
      ? obj.minScore
      : 0;
  return {
    sortBy,
    favoritesOnly: Boolean(obj.favoritesOnly),
    fitGrades,
    visaRisk,
    minScore,
    searchQuery:
      typeof obj.searchQuery === "string" ? obj.searchQuery.slice(0, 120) : "",
  };
}

export interface AccountPayload {
  name: string;
  email: string;
  headline: string;
  phone: string;
  currentLocation: string;
  yearsExperience: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  bio: string;
  targetRoles: string[];
  preferredLocations: string;
  workMode: string;
  employmentType: string;
  expectedSalary: string;
  noticePeriod: string;
  willingToRelocate: boolean;
  visaSponsorship: boolean;
  hasGoogleApiKey: boolean;
  maskedGoogleApiKey: string;
  freeAnalysesUsed: number;
  freeAnalysesLimit: number;
  freeAnalysesRemaining: number;
  onboardingCompleted: boolean;
  githubSyncedFields: string[];
  analyzePreferences?: AnalyzePreferences;
  googleApiKey?: string;
  removeGoogleApiKey?: boolean;
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        accountProfile: true,
        resumes: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { parsedData: true },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const profile = user.accountProfile;
    const latestResume =
      (user.resumes[0]?.parsedData as ParsedResume | null) ?? null;

    const account: AccountPayload = {
      name: user.name || latestResume?.name || "",
      email: user.email,
      headline:
        profile?.headline ||
        latestResume?.experience?.[0]?.title ||
        "",
      phone: profile?.phone || latestResume?.phone || "",
      currentLocation:
        profile?.currentLocation || latestResume?.location || "",
      yearsExperience:
        profile?.yearsExperience != null
          ? String(profile.yearsExperience)
          : latestResume?.totalYearsExperience != null
            ? String(latestResume.totalYearsExperience)
            : "",
      linkedinUrl: profile?.linkedinUrl || latestResume?.linkedin || "",
      githubUrl: profile?.githubUrl || latestResume?.github || "",
      portfolioUrl: profile?.portfolioUrl || latestResume?.website || "",
      bio: profile?.bio || latestResume?.summary || "",
      targetRoles: Array.isArray(profile?.targetRoles)
        ? (profile.targetRoles as string[])
        : [],
      preferredLocations: profile?.preferredLocations || "",
      workMode: profile?.workMode || "Any",
      employmentType: profile?.employmentType || "Full-time",
      expectedSalary: profile?.expectedSalary || "",
      noticePeriod: profile?.noticePeriod || "",
      willingToRelocate: profile?.willingToRelocate ?? false,
      visaSponsorship: profile?.visaSponsorship ?? false,
      hasGoogleApiKey: Boolean(profile?.encryptedGoogleApiKey),
      maskedGoogleApiKey: profile?.encryptedGoogleApiKey
        ? (() => {
            try {
              return maskApiKey(decryptSecret(profile.encryptedGoogleApiKey));
            } catch {
              return "••••••••";
            }
          })()
        : "",
      freeAnalysesUsed: profile?.freeAnalysesUsed ?? 0,
      freeAnalysesLimit: FREE_JOB_ANALYSES_LIMIT,
      freeAnalysesRemaining: Math.max(
        0,
        FREE_JOB_ANALYSES_LIMIT - (profile?.freeAnalysesUsed ?? 0)
      ),
      onboardingCompleted: profile?.onboardingCompleted ?? false,
      githubSyncedFields: Array.isArray(profile?.githubSyncedFields)
        ? (profile.githubSyncedFields as string[])
        : [],
      analyzePreferences: sanitizeAnalyzePreferences(
        profile?.analyzePreferences
      ),
    };

    return NextResponse.json({ account });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load account details",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as Partial<AccountPayload>;
    const cleanStr = (v: unknown) =>
      typeof v === "string" && v.trim() ? v.trim() : null;

    const parsedYears =
      body.yearsExperience !== undefined &&
      String(body.yearsExperience).trim() !== ""
        ? Number(body.yearsExperience)
        : null;

    const cleanTargetRoles = Array.isArray(body.targetRoles)
      ? body.targetRoles
          .map((r) => String(r).trim())
          .filter(Boolean)
          .slice(0, 15)
      : [];

    if (typeof body.name === "string" && body.name.trim()) {
      await prisma.user.update({
        where: { id: session.user.id },
        data: { name: body.name.trim() },
      });
    }

    const encryptedKeyUpdate = body.removeGoogleApiKey
      ? { encryptedGoogleApiKey: null }
      : body.googleApiKey?.trim()
        ? { encryptedGoogleApiKey: encryptSecret(body.googleApiKey.trim()) }
        : {};

    const saved = await prisma.accountProfile.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        headline: cleanStr(body.headline),
        phone: cleanStr(body.phone),
        currentLocation: cleanStr(body.currentLocation),
        yearsExperience: Number.isFinite(parsedYears) ? parsedYears : null,
        linkedinUrl: cleanStr(body.linkedinUrl),
        githubUrl: cleanStr(body.githubUrl),
        portfolioUrl: cleanStr(body.portfolioUrl),
        bio: cleanStr(body.bio),
        targetRoles: cleanTargetRoles,
        preferredLocations: cleanStr(body.preferredLocations),
        workMode: cleanStr(body.workMode) || "Any",
        employmentType: cleanStr(body.employmentType) || "Full-time",
        expectedSalary: cleanStr(body.expectedSalary),
        noticePeriod: cleanStr(body.noticePeriod),
        willingToRelocate: Boolean(body.willingToRelocate),
        visaSponsorship: Boolean(body.visaSponsorship),
        onboardingCompleted: Boolean(body.onboardingCompleted),
        ...(body.analyzePreferences !== undefined
          ? {
              analyzePreferences: sanitizeAnalyzePreferences(
                body.analyzePreferences
              ) as object,
            }
          : {}),
        ...encryptedKeyUpdate,
      },
      update: {
        ...(body.headline !== undefined ? { headline: cleanStr(body.headline) } : {}),
        ...(body.phone !== undefined ? { phone: cleanStr(body.phone) } : {}),
        ...(body.currentLocation !== undefined
          ? { currentLocation: cleanStr(body.currentLocation) }
          : {}),
        ...(body.yearsExperience !== undefined
          ? {
              yearsExperience: Number.isFinite(parsedYears)
                ? parsedYears
                : null,
            }
          : {}),
        ...(body.linkedinUrl !== undefined
          ? { linkedinUrl: cleanStr(body.linkedinUrl) }
          : {}),
        ...(body.githubUrl !== undefined
          ? { githubUrl: cleanStr(body.githubUrl) }
          : {}),
        ...(body.portfolioUrl !== undefined
          ? { portfolioUrl: cleanStr(body.portfolioUrl) }
          : {}),
        ...(body.bio !== undefined ? { bio: cleanStr(body.bio) } : {}),
        ...(body.targetRoles !== undefined
          ? { targetRoles: cleanTargetRoles }
          : {}),
        ...(body.preferredLocations !== undefined
          ? { preferredLocations: cleanStr(body.preferredLocations) }
          : {}),
        ...(body.workMode !== undefined
          ? { workMode: cleanStr(body.workMode) || "Any" }
          : {}),
        ...(body.employmentType !== undefined
          ? { employmentType: cleanStr(body.employmentType) || "Full-time" }
          : {}),
        ...(body.expectedSalary !== undefined
          ? { expectedSalary: cleanStr(body.expectedSalary) }
          : {}),
        ...(body.noticePeriod !== undefined
          ? { noticePeriod: cleanStr(body.noticePeriod) }
          : {}),
        ...(body.willingToRelocate !== undefined
          ? { willingToRelocate: Boolean(body.willingToRelocate) }
          : {}),
        ...(body.visaSponsorship !== undefined
          ? { visaSponsorship: Boolean(body.visaSponsorship) }
          : {}),
        ...(body.onboardingCompleted !== undefined
          ? { onboardingCompleted: Boolean(body.onboardingCompleted) }
          : {}),
        ...(body.analyzePreferences !== undefined
          ? {
              analyzePreferences: sanitizeAnalyzePreferences(
                body.analyzePreferences
              ) as object,
            }
          : {}),
        ...encryptedKeyUpdate,
      },
    });

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, email: true },
    });

    return NextResponse.json({
      account: {
        name: user?.name || "",
        email: user?.email || "",
        headline: saved.headline || "",
        phone: saved.phone || "",
        currentLocation: saved.currentLocation || "",
        yearsExperience:
          saved.yearsExperience != null ? String(saved.yearsExperience) : "",
        linkedinUrl: saved.linkedinUrl || "",
        githubUrl: saved.githubUrl || "",
        portfolioUrl: saved.portfolioUrl || "",
        bio: saved.bio || "",
        targetRoles: Array.isArray(saved.targetRoles)
          ? (saved.targetRoles as string[])
          : [],
        preferredLocations: saved.preferredLocations || "",
        workMode: saved.workMode || "Any",
        employmentType: saved.employmentType || "Full-time",
        expectedSalary: saved.expectedSalary || "",
        noticePeriod: saved.noticePeriod || "",
        willingToRelocate: saved.willingToRelocate,
        visaSponsorship: saved.visaSponsorship,
        hasGoogleApiKey: Boolean(saved.encryptedGoogleApiKey),
        maskedGoogleApiKey: saved.encryptedGoogleApiKey
          ? (() => {
              try {
                return maskApiKey(decryptSecret(saved.encryptedGoogleApiKey));
              } catch {
                return "••••••••";
              }
            })()
          : "",
        freeAnalysesUsed: saved.freeAnalysesUsed,
        freeAnalysesLimit: FREE_JOB_ANALYSES_LIMIT,
        freeAnalysesRemaining: Math.max(
          0,
          FREE_JOB_ANALYSES_LIMIT - saved.freeAnalysesUsed
        ),
        onboardingCompleted: saved.onboardingCompleted,
        githubSyncedFields: Array.isArray(saved.githubSyncedFields)
          ? (saved.githubSyncedFields as string[])
          : [],
        analyzePreferences: sanitizeAnalyzePreferences(
          saved.analyzePreferences
        ),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save account details",
      },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createJobChatGraph } from "@/agent/chat-graph";
import type { JobAnalysisResult } from "@/types/analysis";

const chatRequestSchema = z.object({
  analysisId: z.string().min(1),
  message: z.string().trim().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      })
    )
    .max(20)
    .optional(),
});

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const analysisId = searchParams.get("analysisId");

  if (!analysisId) {
    return NextResponse.json(
      { error: "analysisId is required" },
      { status: 400 }
    );
  }

  const record = await prisma.analysis.findFirst({
    where: {
      id: analysisId,
      jobPosting: { userId: session.user.id },
    },
    include: {
      jobPosting: true,
    },
  });

  if (!record) {
    return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
  }

  const full = (record.fullAnalysis as Record<string, unknown>) ?? {};
  const formatted: JobAnalysisResult = {
    id: record.id,
    jobPostingId: record.jobPostingId,
    selectionProbability: record.selectionProbability,
    rejectionProbability: record.rejectionProbability,
    fitGrade: record.fitGrade as JobAnalysisResult["fitGrade"],
    matchedSkills: (record.matchedSkills as string[]) ?? [],
    missingSkills: (record.missingSkills as string[]) ?? [],
    recommendations: (record.recommendations as string[]) ?? [],
    partialSkills: (full.partialSkills as string[]) ?? [],
    experienceMatch: (full.experienceMatch as JobAnalysisResult["experienceMatch"]) ?? {
      requiredYears: 0,
      candidateYears: 0,
      assessment: "",
    },
    immigrationAndWorkAuth:
      (full.immigrationAndWorkAuth as JobAnalysisResult["immigrationAndWorkAuth"]) ??
      undefined,
    strengths: (full.strengths as string[]) ?? [],
    redFlags: (full.redFlags as string[]) ?? [],
    executiveSummary: (full.executiveSummary as string) ?? "",
    job: {
      id: record.jobPosting.id,
      url: record.jobPosting.url ?? undefined,
      sourceType: record.jobPosting.url ? "url" : "text",
      title: record.jobPosting.title,
      company: record.jobPosting.company,
      location: record.jobPosting.location ?? "Not specified",
      description: record.jobPosting.description,
      requiredSkills:
        ((record.jobPosting.rawData as Record<string, unknown>)
          ?.requiredSkills as string[]) ?? [],
      preferredSkills:
        ((record.jobPosting.rawData as Record<string, unknown>)
          ?.preferredSkills as string[]) ?? [],
      responsibilities:
        ((record.jobPosting.rawData as Record<string, unknown>)
          ?.responsibilities as string[]) ?? [],
      scrapeStatus: "success",
    },
  };

  return NextResponse.json({ analysis: formatted });
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid chat request" },
        { status: 400 }
      );
    }

    const record = await prisma.analysis.findFirst({
      where: {
        id: parsed.data.analysisId,
        jobPosting: { userId: session.user.id },
      },
      include: {
        jobPosting: true,
        resume: true,
      },
    });

    if (!record) {
      return NextResponse.json(
        { error: "Analysis not found" },
        { status: 404 }
      );
    }

    const full = (record.fullAnalysis as Record<string, unknown>) ?? {};

    const graph = createJobChatGraph();
    const result = await graph.invoke({
      userMessage: parsed.data.message,
      history: parsed.data.history ?? [],
      context: {
        resumeText: record.resume.rawText,
        jobTitle: record.jobPosting.title,
        company: record.jobPosting.company,
        location: record.jobPosting.location ?? "Not specified",
        jobDescription: record.jobPosting.description,
        selectionProbability: record.selectionProbability,
        rejectionProbability: record.rejectionProbability,
        fitGrade: record.fitGrade,
        matchedSkills: (record.matchedSkills as string[]) ?? [],
        missingSkills: (record.missingSkills as string[]) ?? [],
        strengths: (full.strengths as string[]) ?? [],
        redFlags: (full.redFlags as string[]) ?? [],
        recommendations: (record.recommendations as string[]) ?? [],
        executiveSummary: (full.executiveSummary as string) ?? "",
        immigrationAndWorkAuth:
          full.immigrationAndWorkAuth as JobAnalysisResult["immigrationAndWorkAuth"],
      },
    });

    return NextResponse.json({
      reply: result.reply,
      blocked: result.blocked,
    });
  } catch (error) {
    console.error("Job chat error:", error);
    return NextResponse.json(
      { error: "Failed to process chat message" },
      { status: 500 }
    );
  }
}

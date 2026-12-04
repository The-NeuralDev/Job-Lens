import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { createJobChatGraph } from "@/agent/chat-graph";
import type { JobAnalysisResult } from "@/types/analysis";

const chatRequestSchema = z.object({
  analysisId: z.string().min(1),
  threadId: z.string().min(1).optional().nullable(),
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
  const requestedThreadId = searchParams.get("threadId");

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
      chatThreads: {
        where: { userId: session.user.id },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          title: true,
          updatedAt: true,
        },
      },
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

  const activeThreadId =
    (requestedThreadId &&
    record.chatThreads.some((t) => t.id === requestedThreadId)
      ? requestedThreadId
      : record.chatThreads[0]?.id) ?? null;

  const messages = activeThreadId
    ? await prisma.jobChatMessage.findMany({
        where: { threadId: activeThreadId },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          content: true,
          blocked: true,
        },
      })
    : [];

  return NextResponse.json({
    analysis: formatted,
    threads: record.chatThreads.map((t) => ({
      id: t.id,
      title: t.title,
      updatedAt: t.updatedAt.toISOString(),
    })),
    activeThreadId,
    messages,
  });
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`chat:${session.user.id}`, 30, 60);
    if (!rl.allowed) {
      return rateLimitErrorResponse(rl.resetSeconds);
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

    let thread = parsed.data.threadId
      ? await prisma.jobChatThread.findFirst({
          where: {
            id: parsed.data.threadId,
            analysisId: record.id,
            userId: session.user.id,
          },
        })
      : null;

    if (!thread) {
      const cleanTitle = parsed.data.message.replace(/\s+/g, " ").trim();
      thread = await prisma.jobChatThread.create({
        data: {
          analysisId: record.id,
          userId: session.user.id,
          title:
            cleanTitle.length > 48
              ? `${cleanTitle.slice(0, 45)}...`
              : cleanTitle,
        },
      });
    }

    await prisma.jobChatMessage.create({
      data: {
        threadId: thread.id,
        role: "user",
        content: parsed.data.message,
      },
    });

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

    await prisma.jobChatMessage.create({
      data: {
        threadId: thread.id,
        role: "assistant",
        content: result.reply,
        blocked: result.blocked,
      },
    });

    await prisma.jobChatThread.update({
      where: { id: thread.id },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({
      reply: result.reply,
      blocked: result.blocked,
      threadId: thread.id,
      threadTitle: thread.title,
    });
  } catch (error) {
    console.error("Job chat error:", error);
    return NextResponse.json(
      { error: "Failed to process chat message" },
      { status: 500 }
    );
  }
}

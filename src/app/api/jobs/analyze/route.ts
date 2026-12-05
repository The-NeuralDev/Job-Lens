import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { FREE_JOB_ANALYSES_LIMIT } from "@/lib/gemini";
import { createJobAnalysisGraph } from "@/agent/graph";
import type { JobAnalysisResult } from "@/types/analysis";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const analyses = await prisma.analysis.findMany({
    where: {
      jobPosting: { userId: session.user.id },
    },
    include: {
      jobPosting: true,
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const formatted: JobAnalysisResult[] = analyses.map((a) => {
    const full = (a.fullAnalysis as Record<string, unknown>) ?? {};
    return {
      id: a.id,
      jobPostingId: a.jobPostingId,
      isFavorite: a.isFavorite,
      selectionProbability: a.selectionProbability,
      rejectionProbability: a.rejectionProbability,
      fitGrade: a.fitGrade as JobAnalysisResult["fitGrade"],
      matchedSkills: (a.matchedSkills as string[]) ?? [],
      missingSkills: (a.missingSkills as string[]) ?? [],
      recommendations: (a.recommendations as string[]) ?? [],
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
        id: a.jobPosting.id,
        url: a.jobPosting.url ?? undefined,
        sourceType: a.jobPosting.url ? "url" : "text",
        title: a.jobPosting.title,
        company: a.jobPosting.company,
        location: a.jobPosting.location ?? "Not specified",
        description: a.jobPosting.description,
        requiredSkills:
          ((a.jobPosting.rawData as Record<string, unknown>)
            ?.requiredSkills as string[]) ?? [],
        preferredSkills:
          ((a.jobPosting.rawData as Record<string, unknown>)
            ?.preferredSkills as string[]) ?? [],
        responsibilities:
          ((a.jobPosting.rawData as Record<string, unknown>)
            ?.responsibilities as string[]) ?? [],
        scrapeStatus: "success",
      },
    };
  });

  return NextResponse.json({ analyses: formatted });
}

export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`analyze:${userId}`, 15, 60);
  if (!rl.allowed) {
    return rateLimitErrorResponse(rl.resetSeconds);
  }

  const body = await req.json();
  const { resumeId, rawInput } = body as {
    resumeId?: string;
    rawInput?: string;
  };

  if (!resumeId || !rawInput?.trim()) {
    return NextResponse.json(
      { error: "resumeId and rawInput are required" },
      { status: 400 }
    );
  }

  const accountProfile = await prisma.accountProfile.findUnique({
    where: { userId },
    select: { encryptedGoogleApiKey: true, freeAnalysesUsed: true },
  });

  const hasPersonalKey = Boolean(accountProfile?.encryptedGoogleApiKey);
  const freeUsed = accountProfile?.freeAnalysesUsed ?? 0;
  const freeRemaining = Math.max(0, FREE_JOB_ANALYSES_LIMIT - freeUsed);

  if (!hasPersonalKey) {
    if (freeRemaining <= 0) {
      return NextResponse.json(
        {
          error:
            "You have used all 2 free job analyses. Please add your own Google AI Studio API key to continue.",
          code: "API_KEY_REQUIRED",
        },
        { status: 403 }
      );
    }

    if (!process.env.GOOGLE_AI_API_KEY?.trim()) {
      return NextResponse.json(
        {
          error:
            "Google AI Studio API key is required before running job analytics. Please add your API key.",
          code: "API_KEY_REQUIRED",
        },
        { status: 403 }
      );
    }

    const requestedCount = Math.max(
      1,
      rawInput
        .split(/\r?\n---\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean).length
    );
    if (requestedCount > freeRemaining) {
      return NextResponse.json(
        {
          error: `You have ${freeRemaining} free job ${freeRemaining === 1 ? "analysis" : "analyses"} remaining, but queued ${requestedCount} jobs. Remove extra jobs or add your own Google AI Studio API key.`,
          code: "API_KEY_REQUIRED",
        },
        { status: 403 }
      );
    }
  }

  const resume = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
  });

  if (!resume) {
    return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, payload: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`)
        );
      };

      try {
        const analysisSession = await prisma.analysisSession.create({
          data: {
            userId,
            resumeId: resume.id,
            title: `Analysis ${new Date().toLocaleDateString()}`,
          },
        });

        const graph = createJobAnalysisGraph((evt) => {
          send(evt.type, evt);
        });

        const finalState = await graph.invoke({
          resumeText: resume.rawText,
          rawInput,
        });

        const savedResults: JobAnalysisResult[] = [];

        for (const item of finalState.analyses) {
          const jobRecord = await prisma.jobPosting.create({
            data: {
              userId,
              sessionId: analysisSession.id,
              url: item.job.url ?? null,
              title: item.job.title,
              company: item.job.company,
              location: item.job.location,
              description: item.job.description,
              rawData: item.job as object,
            },
          });

          const analysisRecord = await prisma.analysis.create({
            data: {
              jobPostingId: jobRecord.id,
              resumeId: resume.id,
              selectionProbability: item.selectionProbability,
              rejectionProbability: item.rejectionProbability,
              fitGrade: item.fitGrade,
              matchedSkills: item.matchedSkills,
              missingSkills: item.missingSkills,
              recommendations: item.recommendations,
              fullAnalysis: {
                partialSkills: item.partialSkills,
                experienceMatch: item.experienceMatch,
                immigrationAndWorkAuth: item.immigrationAndWorkAuth
                  ? ({ ...item.immigrationAndWorkAuth } as Record<string, unknown>)
                  : null,
                strengths: item.strengths,
                redFlags: item.redFlags,
                executiveSummary: item.executiveSummary,
              } as object,
            },
          });

          savedResults.push({
            ...item,
            id: analysisRecord.id,
            jobPostingId: jobRecord.id,
          });
        }

        let nextFreeRemaining = freeRemaining;
        if (!hasPersonalKey && savedResults.length > 0) {
          const updatedProfile = await prisma.accountProfile.upsert({
            where: { userId },
            create: { userId, freeAnalysesUsed: savedResults.length },
            update: { freeAnalysesUsed: { increment: savedResults.length } },
            select: { freeAnalysesUsed: true },
          });
          nextFreeRemaining = Math.max(
            0,
            FREE_JOB_ANALYSES_LIMIT - updatedProfile.freeAnalysesUsed
          );
        }

        const rejectedJobs = finalState.scrapedJobs.filter(
          (j) => j.scrapeStatus === "rejected"
        );

        send("done", {
          message: `Analysis complete for ${savedResults.length} job${savedResults.length === 1 ? "" : "s"}.`,
          analyses: savedResults,
          rejectedJobs,
          freeAnalysesRemaining: nextFreeRemaining,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Unexpected agent error";
        send("error", { message: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

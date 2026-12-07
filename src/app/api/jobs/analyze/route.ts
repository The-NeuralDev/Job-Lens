import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { FREE_JOB_ANALYSES_LIMIT } from "@/lib/gemini";
import { createJobAnalysisGraph } from "@/agent/graph";
import { analyzeJobFit } from "@/agent/tools/analyze-fit";
import type { JobAnalysisResult } from "@/types/analysis";
import type { ScrapedJob } from "@/types/job";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [analyses, savedJobs] = await Promise.all([
    prisma.analysis.findMany({
      where: {
        jobPosting: { userId: session.user.id },
      },
      include: {
        jobPosting: true,
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.jobPosting.findMany({
      where: {
        userId: session.user.id,
        analysis: null,
      },
      orderBy: { scrapedAt: "desc" },
      take: 50,
      select: {
        id: true,
        url: true,
        title: true,
        company: true,
        location: true,
        description: true,
        scrapedAt: true,
        rawData: true,
      },
    }),
  ]);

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

  return NextResponse.json(
    { analyses: formatted, savedJobs },
    { headers: { "Cache-Control": "no-store" } }
  );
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
  const { resumeId, rawInput, savedJobIds } = body as {
    resumeId?: string;
    rawInput?: string;
    savedJobIds?: string[];
  };

  const hasSavedJobIds = Array.isArray(savedJobIds) && savedJobIds.length > 0;
  if (!resumeId || (!rawInput?.trim() && !hasSavedJobIds)) {
    return NextResponse.json(
      { error: "resumeId and rawInput or savedJobIds are required" },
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

    const requestedCount = hasSavedJobIds
      ? savedJobIds.length
      : Math.max(
          1,
          (rawInput || "")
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

      // Send SSE comment heartbeats every 12s so Cloudflare Proxy never drops idle streams at 100s
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Stream already closed
        }
      }, 12_000);

      try {
        const analysisSession = await prisma.analysisSession.create({
          data: {
            userId,
            resumeId: resume.id,
            title: `Analysis ${new Date().toLocaleDateString()}`,
          },
        });

        const savedResults: JobAnalysisResult[] = [];
        let rejectedJobs: ScrapedJob[] = [];

        if (hasSavedJobIds) {
          const savedJobsToAnalyze = await prisma.jobPosting.findMany({
            where: {
              id: { in: savedJobIds },
              userId,
              analysis: null,
            },
          });

          for (let i = 0; i < savedJobsToAnalyze.length; i++) {
            const jobRow = savedJobsToAnalyze[i];
            const raw = (jobRow.rawData as Record<string, unknown>) ?? {};
            const scrapedJob: ScrapedJob = {
              id: jobRow.id,
              url: jobRow.url ?? undefined,
              sourceType: jobRow.url ? "url" : "text",
              title: jobRow.title,
              company: jobRow.company,
              location: jobRow.location ?? "Not specified",
              description: jobRow.description,
              requiredSkills: Array.isArray(raw.requiredSkills)
                ? (raw.requiredSkills as string[])
                : [],
              preferredSkills: Array.isArray(raw.preferredSkills)
                ? (raw.preferredSkills as string[])
                : [],
              responsibilities: Array.isArray(raw.responsibilities)
                ? (raw.responsibilities as string[])
                : [],
              scrapeStatus: "success",
            };

            send("scraped", { data: scrapedJob });
            send("status", {
              message: `Analyzing fit for ${jobRow.title} (${i + 1}/${savedJobsToAnalyze.length})...`,
            });

            const item = await analyzeJobFit(resume.rawText, scrapedJob);

            await prisma.jobPosting.update({
              where: { id: jobRow.id },
              data: { sessionId: analysisSession.id },
            });

            const analysisRecord = await prisma.analysis.create({
              data: {
                jobPostingId: jobRow.id,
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

            const resultItem: JobAnalysisResult = {
              ...item,
              id: analysisRecord.id,
              jobPostingId: jobRow.id,
            };
            savedResults.push(resultItem);
            send("analyzed", { data: resultItem });
          }
        } else {
          const graph = createJobAnalysisGraph((evt) => {
            send(evt.type, evt);
          });

          const finalState = await graph.invoke({
            resumeText: resume.rawText,
            rawInput: rawInput || "",
          });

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

          rejectedJobs = finalState.scrapedJobs.filter(
            (j) => j.scrapeStatus === "rejected"
          );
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
        clearInterval(heartbeat);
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

export async function DELETE(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json(
      { error: "Analysis id is required" },
      { status: 400 }
    );
  }

  const existing = await prisma.analysis.findFirst({
    where: { id, jobPosting: { userId } },
    select: { id: true, jobPostingId: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Analysis record not found" },
      { status: 404 }
    );
  }

  await prisma.jobPosting.delete({
    where: { id: existing.jobPostingId },
  });

  return NextResponse.json({ deleted: true });
}

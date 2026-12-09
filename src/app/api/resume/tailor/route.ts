import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateTailoredResume } from "@/agent/tools/generate-resume";
import type { ScrapedJob } from "@/types/job";
import type { ResumePageTarget, TailoringTone } from "@/types/resume";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { analysisId, tone, customKeywords, pageTarget } =
      (await req.json()) as {
        analysisId?: string;
        tone?: TailoringTone;
        customKeywords?: string;
        pageTarget?: ResumePageTarget;
      };
    if (!analysisId) {
      return NextResponse.json(
        { error: "analysisId is required" },
        { status: 400 }
      );
    }

    const analysis = await prisma.analysis.findFirst({
      where: {
        id: analysisId,
        jobPosting: { userId: session.user.id },
      },
      include: {
        jobPosting: true,
        resume: true,
      },
    });

    if (!analysis) {
      return NextResponse.json(
        { error: "Analysis not found" },
        { status: 404 }
      );
    }

    const job: ScrapedJob = {
      id: analysis.jobPosting.id,
      url: analysis.jobPosting.url ?? undefined,
      sourceType: analysis.jobPosting.url ? "url" : "text",
      title: analysis.jobPosting.title,
      company: analysis.jobPosting.company,
      location: analysis.jobPosting.location ?? "",
      description: analysis.jobPosting.description,
      requiredSkills:
        ((analysis.jobPosting.rawData as Record<string, unknown>)
          ?.requiredSkills as string[]) ?? [],
      preferredSkills:
        ((analysis.jobPosting.rawData as Record<string, unknown>)
          ?.preferredSkills as string[]) ?? [],
      responsibilities:
        ((analysis.jobPosting.rawData as Record<string, unknown>)
          ?.responsibilities as string[]) ?? [],
      scrapeStatus: "success",
    };

    const result = await generateTailoredResume({
      resumeText: analysis.resume.rawText,
      job,
      missingSkills: (analysis.missingSkills as string[]) ?? [],
      recommendations: (analysis.recommendations as string[]) ?? [],
      originalScore: analysis.selectionProbability,
      originalGrade: analysis.fitGrade,
      tone,
      customKeywords,
      pageTarget,
    });

    return NextResponse.json({
      tailoredResume: result.resume,
      comparison: result.comparison,
      principlesApplied: result.principlesApplied,
      jobTitle: job.title,
      company: job.company,
    });
  } catch (error) {
    console.error("Tailor resume error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate tailored resume";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

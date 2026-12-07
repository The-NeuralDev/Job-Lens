import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { extractJobFromSnapshotWithLLM } from "@/lib/extension-extractor";

const addJobSchema = z.object({
  url: z.string().trim().url().max(2000).optional().or(z.literal("")),
  pageTitle: z.string().trim().max(400).optional(),
  source: z.string().trim().max(100).optional(),
  jsonLd: z.array(z.unknown()).max(10).optional(),
  rawHtml: z.string().max(250000).optional(),
  rawText: z.string().max(100000).optional(),
  // Optional direct overrides
  title: z.string().trim().max(300).optional(),
  company: z.string().trim().max(200).optional(),
  location: z.string().trim().max(200).optional(),
  description: z.string().trim().max(60000).optional(),
});

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const savedJobs = await prisma.jobPosting.findMany({
    where: { userId, analysis: null },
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
  });

  return NextResponse.json({ savedJobs });
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`ext-job:${userId}`, 60, 60);
    if (!rl.allowed) {
      return rateLimitErrorResponse(rl.resetSeconds);
    }

    const body = await req.json();
    const parsed = addJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid job payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const cleanUrl = data.url?.trim() || null;
    const source = data.source?.trim() || "extension";

    const hasSnapshot =
      Boolean(data.rawHtml?.trim()) ||
      Boolean(data.rawText?.trim()) ||
      Boolean(data.jsonLd?.length);

    if (!hasSnapshot && (!data.title || !data.description)) {
      return NextResponse.json(
        { error: "Page snapshot or job description is required." },
        { status: 400 }
      );
    }

    let title = data.title?.trim() || data.pageTitle?.trim() || "Unknown Role";
    let company = data.company?.trim() || "Unknown Company";
    let location = data.location?.trim() || "Not specified";
    let description = data.description?.trim() || data.rawText?.trim() || "";
    let rawDataPayload: Record<string, unknown> = {
      title,
      company,
      location,
      description,
      url: cleanUrl ?? undefined,
      sourceType: "extension",
      source,
      scrapeStatus: "success",
    };

    if (hasSnapshot) {
      const extracted = await extractJobFromSnapshotWithLLM({
        url: cleanUrl ?? undefined,
        pageTitle: data.pageTitle,
        source,
        jsonLd: data.jsonLd,
        rawHtml: data.rawHtml,
        rawText: data.rawText,
      });

      if (!extracted.isJobPosting) {
        return NextResponse.json(
          {
            error:
              extracted.rejectionReason ||
              "This page does not appear to contain a valid job posting.",
          },
          { status: 422 }
        );
      }

      title = extracted.title;
      company = extracted.company;
      location = extracted.location;
      description = extracted.description;
      rawDataPayload = {
        ...extracted,
        url: cleanUrl ?? undefined,
        sourceType: "extension",
        source,
        scrapeStatus: "success",
      };
    }

    if (description.length < 50) {
      return NextResponse.json(
        { error: "Captured job description is too short." },
        { status: 400 }
      );
    }

    // Deduplicate by URL for this user if already saved
    if (cleanUrl) {
      const existing = await prisma.jobPosting.findFirst({
        where: { userId, url: cleanUrl },
        include: { analysis: { select: { id: true } } },
      });

      if (existing) {
        const updated = await prisma.jobPosting.update({
          where: { id: existing.id },
          data: {
            title,
            company,
            location,
            description,
            scrapedAt: new Date(),
            rawData: rawDataPayload as object,
          },
          select: {
            id: true,
            url: true,
            title: true,
            company: true,
            location: true,
            scrapedAt: true,
          },
        });

        return NextResponse.json({
          job: updated,
          alreadyAnalyzed: Boolean(existing.analysis),
          updated: true,
        });
      }
    }

    const created = await prisma.jobPosting.create({
      data: {
        userId,
        url: cleanUrl,
        title,
        company,
        location,
        description,
        rawData: rawDataPayload as object,
      },
      select: {
        id: true,
        url: true,
        title: true,
        company: true,
        location: true,
        scrapedAt: true,
      },
    });

    return NextResponse.json({ job: created, created: true }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save job posting",
      },
      { status: 500 }
    );
  }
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
    return NextResponse.json({ error: "Job id is required" }, { status: 400 });
  }

  const deleted = await prisma.jobPosting.deleteMany({
    where: { id, userId, analysis: null },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Saved job not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}

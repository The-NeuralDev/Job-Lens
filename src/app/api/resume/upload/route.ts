import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";
import { validateAndParseResume } from "@/agent/tools/parse-resume";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
  const result = await pdfParse(buffer);
  return result.text || "";
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const resumes = await prisma.resume.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return NextResponse.json({ resumes });
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`upload:${session.user.id}`, 10, 10 * 60);
    if (!rl.allowed) {
      return rateLimitErrorResponse(rl.resetSeconds);
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true },
    });
    if (!dbUser) {
      return NextResponse.json(
        { error: "Session expired. Please sign out and sign in again." },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "Only PDF resume files are accepted. Please select a PDF." },
        { status: 400 }
      );
    }

    const lowerName = file.name.toLowerCase();
    const isPdfMime =
      file.type === "application/pdf" || file.type === "application/x-pdf";
    if (!lowerName.endsWith(".pdf") && !isPdfMime) {
      return NextResponse.json(
        {
          error:
            "Invalid file format. Only PDF files are accepted — please upload a proper resume PDF.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          error:
            "File size exceeds the 5MB limit. Please compress or upload a smaller resume PDF.",
        },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Check PDF magic bytes (%PDF-)
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json(
        {
          error:
            "This file is not a valid PDF document. Please upload a proper resume PDF.",
        },
        { status: 400 }
      );
    }

    const rawText = await extractPdfText(buffer);

    if (rawText.trim().length < 80) {
      return NextResponse.json(
        {
          error:
            "Could not extract enough text from this PDF (it may be empty or a scanned image). Please upload a text-based resume PDF.",
        },
        { status: 422 }
      );
    }

    // AI Guardrail: Verify the PDF is actually a resume before storing
    const validation = await validateAndParseResume(rawText);
    if (!validation.isResume || !validation.parsed) {
      return NextResponse.json(
        {
          error: `Rejected: ${
            validation.reason ||
            "This PDF does not appear to be a resume."
          } Please upload a proper resume PDF.`,
        },
        { status: 422 }
      );
    }

    // Store validated PDF on disk
    const uploadDir = path.join(process.cwd(), "uploads", "resumes");
    await mkdir(uploadDir, { recursive: true });
    const safeName = `${session.user.id}-${Date.now()}-${file.name.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    )}`;
    const filePath = path.join(uploadDir, safeName);
    await writeFile(filePath, buffer);

    const resume = await prisma.resume.create({
      data: {
        userId: session.user.id,
        fileName: file.name,
        filePath,
        rawText,
        parsedData: validation.parsed as object,
      },
    });

    return NextResponse.json({ resume }, { status: 201 });
  } catch (error) {
    console.error("Resume upload error:", error);
    return NextResponse.json(
      { error: "Failed to process resume PDF. Please try again." },
      { status: 500 }
    );
  }
}

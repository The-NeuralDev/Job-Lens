import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ResumePdfDocument } from "@/components/resume-builder/resume-pdf-document";
import type {
  ParsedResume,
  ResumeLayoutId,
  ResumeStyleConfig,
} from "@/types/resume";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as {
      analysisId?: string;
      content: ParsedResume;
      layout: ResumeLayoutId;
      styleConfig: ResumeStyleConfig;
      pageSplitIndex?: number;
    };

    if (!body.content) {
      return NextResponse.json(
        { error: "Resume content is required" },
        { status: 400 }
      );
    }

    const pdfElement = React.createElement(ResumePdfDocument, {
      resume: body.content,
      layout: body.layout || "modern",
      styleConfig: body.styleConfig,
      pageSplitIndex: body.pageSplitIndex,
    });

    const buffer = await renderToBuffer(
      pdfElement as unknown as React.ReactElement<Record<string, unknown>>
    );

    if (body.analysisId) {
      await prisma.generatedResume
        .create({
          data: {
            analysisId: body.analysisId,
            userId: session.user.id,
            layout: body.layout || "modern",
            styleConfig: body.styleConfig as object,
            content: body.content as object,
          },
        })
        .catch(() => null);
    }

    const fileName = `${(body.content.name || "Resume").replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    )}_Tailored.pdf`;

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    console.error("PDF generation error:", error);
    return NextResponse.json(
      { error: "Failed to generate PDF" },
      { status: 500 }
    );
  }
}

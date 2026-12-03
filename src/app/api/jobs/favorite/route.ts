import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const favoriteSchema = z.object({
  analysisId: z.string().min(1),
  isFavorite: z.boolean(),
});

export async function PATCH(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = favoriteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const existing = await prisma.analysis.findFirst({
      where: {
        id: parsed.data.analysisId,
        jobPosting: { userId: session.user.id },
      },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Analysis not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.analysis.update({
      where: { id: existing.id },
      data: { isFavorite: parsed.data.isFavorite },
      select: { id: true, isFavorite: true },
    });

    return NextResponse.json({ analysis: updated });
  } catch (error) {
    console.error("Favorite toggle error:", error);
    return NextResponse.json(
      { error: "Failed to update favorite" },
      { status: 500 }
    );
  }
}

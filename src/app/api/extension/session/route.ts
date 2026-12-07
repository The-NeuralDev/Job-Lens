import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FREE_JOB_ANALYSES_LIMIT } from "@/lib/gemini";

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 401 }
    );
  }

  const [user, latestResume, profile, savedJobsCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, image: true },
    }),
    prisma.resume.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, fileName: true, createdAt: true },
    }),
    prisma.accountProfile.findUnique({
      where: { userId },
      select: { encryptedGoogleApiKey: true, freeAnalysesUsed: true },
    }),
    prisma.jobPosting.count({
      where: { userId, analysis: null },
    }),
  ]);

  if (!user) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 401 }
    );
  }

  const hasPersonalKey = Boolean(profile?.encryptedGoogleApiKey);
  const freeRemaining = Math.max(
    0,
    FREE_JOB_ANALYSES_LIMIT - (profile?.freeAnalysesUsed ?? 0)
  );

  return NextResponse.json({
    authenticated: true,
    user,
    activeResume: latestResume,
    hasPersonalKey,
    freeAnalysesRemaining: freeRemaining,
    savedJobsCount,
  });
}

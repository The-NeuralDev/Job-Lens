import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { checkRateLimit, rateLimitErrorResponse } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimit(`test-key:${session.user.id}`, 5, 60);
    if (!rl.allowed) {
      return rateLimitErrorResponse(rl.resetSeconds);
    }

    const body = (await req.json().catch(() => ({}))) as { apiKey?: string };
    let keyToTest = body.apiKey?.trim() || "";

    if (!keyToTest) {
      const profile = await prisma.accountProfile.findUnique({
        where: { userId: session.user.id },
        select: { encryptedGoogleApiKey: true },
      });
      if (profile?.encryptedGoogleApiKey) {
        keyToTest = decryptSecret(profile.encryptedGoogleApiKey);
      }
    }

    if (!keyToTest) {
      return NextResponse.json(
        { ok: false, error: "Please paste a Google AI Studio API key first." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
        keyToTest
      )}`,
      { method: "GET", cache: "no-store" }
    );

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return NextResponse.json(
        {
          ok: false,
          error:
            errData?.error?.message ||
            `Connection failed (HTTP ${res.status})`,
        },
        { status: 200 }
      );
    }

    const data = (await res.json().catch(() => ({}))) as {
      models?: Array<{ name?: string }>;
    };
    const modelCount = Array.isArray(data.models) ? data.models.length : 0;

    return NextResponse.json({
      ok: true,
      message: `Connected · ${modelCount} Gemini models accessible`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to test API key",
      },
      { status: 500 }
    );
  }
}

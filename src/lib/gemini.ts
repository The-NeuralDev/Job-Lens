import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";

export const FREE_JOB_ANALYSES_LIMIT = 2;

const MODEL_FALLBACK_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.6-flash",
  "gemini-flash-latest",
];

export async function resolveGoogleApiKey(
  explicitKey?: string,
  allowEnvFallback = true
): Promise<string> {
  if (explicitKey?.trim()) {
    return explicitKey.trim();
  }

  try {
    const session = await auth();
    if (session?.user?.id) {
      const profile = await prisma.accountProfile.findUnique({
        where: { userId: session.user.id },
        select: { encryptedGoogleApiKey: true },
      });
      if (profile?.encryptedGoogleApiKey) {
        return decryptSecret(profile.encryptedGoogleApiKey);
      }
      if (!allowEnvFallback) {
        throw new Error(
          "No Google AI Studio API key found in your profile. Please add your API key in Account Settings."
        );
      }
    }
  } catch (err) {
    if (!allowEnvFallback) {
      throw err instanceof Error
        ? err
        : new Error("Google AI Studio API key is required.");
    }
  }

  if (!allowEnvFallback) {
    throw new Error(
      "Google AI Studio API key is required in your user profile."
    );
  }

  const envKey = process.env.GOOGLE_AI_API_KEY;
  if (!envKey) {
    throw new Error(
      "No Google AI Studio API key configured. Please add your API key in Account Settings."
    );
  }
  return envKey;
}

export function getGeminiModel(options?: {
  temperature?: number;
  model?: string;
  maxRetries?: number;
  apiKey?: string;
}) {
  const apiKey = options?.apiKey || process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GOOGLE_AI_API_KEY is not configured. Please add your Google AI Studio API key in Account Settings."
    );
  }

  return new ChatGoogleGenerativeAI({
    apiKey,
    model:
      options?.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
    temperature: options?.temperature ?? 0.2,
    maxRetries: options?.maxRetries ?? 1,
  });
}

export async function invokeGemini(
  prompt: string,
  options?: { temperature?: number; model?: string; apiKey?: string }
): Promise<string> {
  const apiKey = await resolveGoogleApiKey(options?.apiKey);
  const preferred = options?.model ?? process.env.GEMINI_MODEL;
  const candidates = preferred
    ? [preferred, ...MODEL_FALLBACK_CHAIN.filter((m) => m !== preferred)]
    : MODEL_FALLBACK_CHAIN;

  let lastError: unknown;
  for (const modelName of candidates) {
    try {
      const model = getGeminiModel({
        temperature: options?.temperature ?? 0.2,
        model: modelName,
        maxRetries: 0,
        apiKey,
      });
      const response = await model.invoke(prompt, {
        signal: AbortSignal.timeout(30_000),
      });
      if (typeof response.content === "string") {
        return response.content;
      }
      if (Array.isArray(response.content)) {
        const textParts = response.content
          .map((part) => {
            if (typeof part === "string") return part;
            if (
              part &&
              typeof part === "object" &&
              "text" in part &&
              typeof (part as { text?: unknown }).text === "string"
            ) {
              return (part as { text: string }).text;
            }
            return "";
          })
          .filter(Boolean);
        if (textParts.length > 0) {
          return textParts.join("\n");
        }
      }
      return JSON.stringify(response.content);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/503|429|404|UNAVAILABLE|overloaded|timeout|aborted/i.test(msg)) {
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini models failed");
}

function sanitizeJsonStringLiterals(raw: string): string {
  let out = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString) {
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export function extractJsonFromModelText<T>(text: string): T {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryParse = (raw: string): unknown => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = JSON.parse(sanitizeJsonStringLiterals(raw));
    }
    if (Array.isArray(parsed)) {
      const textBlock = parsed.find(
        (p) =>
          p &&
          typeof p === "object" &&
          "text" in p &&
          typeof (p as { text?: unknown }).text === "string"
      ) as { text: string } | undefined;
      if (textBlock) {
        return extractJsonFromModelText<T>(textBlock.text);
      }
    }
    return parsed;
  };

  try {
    return tryParse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return tryParse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error("Failed to parse JSON from model response");
  }
}

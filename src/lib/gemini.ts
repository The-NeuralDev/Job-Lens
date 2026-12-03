import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

const MODEL_FALLBACK_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
];

export function getGeminiModel(options?: {
  temperature?: number;
  model?: string;
  maxRetries?: number;
}) {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GOOGLE_AI_API_KEY is not configured. Please add your Google AI Studio API key to .env."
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
  options?: { temperature?: number; model?: string }
): Promise<string> {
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
        maxRetries: 1,
      });
      const response = await model.invoke(prompt);
      return typeof response.content === "string"
        ? response.content
        : JSON.stringify(response.content);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/503|429|404|UNAVAILABLE|overloaded/i.test(msg)) {
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini models failed");
}

export function extractJsonFromModelText<T>(text: string): T {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error("Failed to parse JSON from model response");
  }
}

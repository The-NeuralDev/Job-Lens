import { describe, expect, it, vi } from "vitest";
import { formatProbability, getGradeColor } from "@/lib/utils";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

import { extractJsonFromModelText } from "@/lib/gemini";

describe("utils & gemini JSON parsing", () => {
  it("clamps and rounds probabilities between 0 and 100", () => {
    expect(formatProbability(-10)).toBe(0);
    expect(formatProbability(82.6)).toBe(83);
    expect(formatProbability(125)).toBe(100);
  });

  it("maps fit grades A-F to badge classes", () => {
    expect(getGradeColor("A")).toContain("emerald");
    expect(getGradeColor("B")).toContain("blue");
    expect(getGradeColor("C")).toContain("amber");
    expect(getGradeColor("D")).toContain("orange");
    expect(getGradeColor("F")).toContain("rose");
  });

  it("extracts JSON from fenced markdown and noisy LLM text", () => {
    expect(
      extractJsonFromModelText<{ score: number }>('```json\n{"score":91}\n```')
    ).toEqual({ score: 91 });

    expect(
      extractJsonFromModelText<{ ok: boolean }>(
        'Here is the output:\n{"ok": true}\nHope that helps!'
      )
    ).toEqual({ ok: true });
  });

  it("unwraps multi-part Gemini content block arrays", () => {
    const payload = JSON.stringify([
      {
        type: "text",
        text: '```json\n{"title":"Software Engineer","company":"Warner Music Group"}\n```',
      },
    ]);
    expect(
      extractJsonFromModelText<{ title: string; company: string }>(payload)
    ).toEqual({ title: "Software Engineer", company: "Warner Music Group" });
  });

  it("sanitizes raw control characters inside JSON string literals", () => {
    const malformed = '{"summary":"Line one\nLine two\tindented"}';
    expect(extractJsonFromModelText<{ summary: string }>(malformed)).toEqual({
      summary: "Line one\nLine two\tindented",
    });
  });

  it("throws when model output contains no valid JSON", () => {
    expect(() => extractJsonFromModelText("plain text only")).toThrow();
  });
});

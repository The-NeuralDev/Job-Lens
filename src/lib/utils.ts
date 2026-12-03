import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatProbability(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function getGradeColor(grade: string): string {
  switch (grade) {
    case "A":
      return "text-emerald-700 bg-emerald-50 border-emerald-200";
    case "B":
      return "text-blue-700 bg-blue-50 border-blue-200";
    case "C":
      return "text-amber-700 bg-amber-50 border-amber-200";
    case "D":
      return "text-orange-700 bg-orange-50 border-orange-200";
    default:
      return "text-rose-700 bg-rose-50 border-rose-200";
  }
}

"use client";

interface FitScoreRingProps {
  percentage: number;
  label: string;
  variant: "selection" | "rejection";
  size?: number;
}

export function FitScoreRing({
  percentage,
  label,
  variant,
  size = 76,
}: FitScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor = variant === "selection" ? "#10b981" : "#f43f5e";
  const trackColor = variant === "selection" ? "#d1fae5" : "#ffe4e6";

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-[#1d1d1f]">
          {clamped}%
        </span>
      </div>
      <span className="text-[11px] font-medium text-[#6e6e73]">{label}</span>
    </div>
  );
}

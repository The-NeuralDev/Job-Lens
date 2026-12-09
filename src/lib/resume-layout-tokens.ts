import type { ResumeStyleConfig } from "@/types/resume";

export const PX_TO_PT = 0.75;

export function getResumeMetrics(styleConfig: ResumeStyleConfig) {
  const pageTarget = styleConfig.pageTarget === 1 ? 1 : 2;

  const paddingPx =
    styleConfig.margins === "narrow"
      ? 28
      : styleConfig.margins === "wide"
        ? 44
        : 36;

  const fontSizePx =
    styleConfig.fontSize === "compact"
      ? 11
      : styleConfig.fontSize === "relaxed"
        ? 13
        : pageTarget === 1
          ? 11.2
          : 12.2;

  const lineHeight =
    styleConfig.lineHeight === "tight"
      ? 1.32
      : styleConfig.lineHeight === "airy"
        ? 1.54
        : 1.42;

  const sectionGapPx =
    styleConfig.fontSize === "compact"
      ? 12
      : styleConfig.fontSize === "relaxed"
        ? 20
        : 16;

  return {
    pageTarget,
    paddingPx,
    paddingPt: +(paddingPx * PX_TO_PT).toFixed(2),
    fontSizePx,
    fontSizePt: +(fontSizePx * PX_TO_PT).toFixed(2),
    lineHeight,
    sectionGapPx,
    sectionGapPt: +(sectionGapPx * PX_TO_PT).toFixed(2),
    nameSizePx: 24,
    nameSizePt: 18,
    contactSizePx: 10.5,
    contactSizePt: 7.88,
    sectionTitleSizePx: 11,
    sectionTitleSizePt: 8.25,
    skillChipSizePx: 10,
    skillChipSizePt: 7.5,
  };
}

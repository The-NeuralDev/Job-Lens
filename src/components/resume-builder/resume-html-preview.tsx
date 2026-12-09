"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { getResumeMetrics } from "@/lib/resume-layout-tokens";
import type {
  ParsedResume,
  ResumeLayoutId,
  ResumeSectionKey,
  ResumeStyleConfig,
} from "@/types/resume";

interface ResumeHtmlPreviewProps {
  resume: ParsedResume;
  layout: ResumeLayoutId;
  styleConfig: ResumeStyleConfig;
  onSplitIndexChange?: (splitIndex: number) => void;
}

interface PreviewBlock {
  id: string;
  section: ResumeSectionKey | "header";
  isFirstInSection: boolean;
  render: (showContHeading?: boolean) => React.ReactNode;
}

const BULLET_CHAR: Record<
  NonNullable<ResumeStyleConfig["bulletStyle"]>,
  string
> = {
  dot: "•",
  dash: "–",
  square: "▪",
};

export function ResumeHtmlPreview({
  resume,
  layout,
  styleConfig,
  onSplitIndexChange,
}: ResumeHtmlPreviewProps) {
  const accent = styleConfig.accentColor || "#0071e3";
  const hidden = useMemo(
    () => new Set(styleConfig.hiddenSections ?? []),
    [styleConfig.hiddenSections]
  );
  const bulletChar = BULLET_CHAR[styleConfig.bulletStyle ?? "dot"];
  const metrics = getResumeMetrics(styleConfig);
  const pageTarget = metrics.pageTarget;
  const skillStyle =
    styleConfig.skillStyle ??
    (layout === "minimal" || layout === "classic" ? "inline" : "chips");

  const fontStyle =
    styleConfig.fontFamily === "Georgia"
      ? "Georgia, Times, serif"
      : styleConfig.fontFamily === "Helvetica"
        ? "Helvetica, Arial, sans-serif"
        : "Inter, -apple-system, BlinkMacSystemFont, sans-serif";

  const sizeClass =
    styleConfig.fontSize === "compact"
      ? "text-[11px]"
      : styleConfig.fontSize === "relaxed"
        ? "text-[13px]"
        : pageTarget === 1
          ? "text-[11.2px]"
          : "text-[12.2px]";

  const leadingClass =
    styleConfig.lineHeight === "tight"
      ? "leading-[1.32]"
      : styleConfig.lineHeight === "airy"
        ? "leading-[1.54]"
        : "leading-[1.42]";

  const paddingClass =
    styleConfig.margins === "narrow"
      ? "p-5 sm:p-7"
      : styleConfig.margins === "wide"
        ? "p-7 sm:p-11"
        : "p-6 sm:p-9";

  const sectionSpacing =
    styleConfig.fontSize === "compact"
      ? "mb-3"
      : styleConfig.fontSize === "relaxed"
        ? "mb-5"
        : "mb-4";

  const contactParts = useMemo(
    () =>
      [
        resume.email,
        resume.phone,
        resume.location,
        resume.linkedin,
        resume.github,
        resume.website,
      ].filter(Boolean),
    [
      resume.email,
      resume.phone,
      resume.location,
      resume.linkedin,
      resume.github,
      resume.website,
    ]
  );

  const headingClass = `mb-1.5 text-[11px] font-bold tracking-wider uppercase ${
    styleConfig.showDividers ? "border-b border-[#d2d2d7] pb-0.5" : ""
  }`;

  const blocks = useMemo<PreviewBlock[]>(() => {
    const list: PreviewBlock[] = [];

    // Header Block
    list.push({
      id: "header",
      section: "header",
      isFirstInSection: true,
      render: () => (
        <div
          className={`mb-4 ${
            layout === "modern"
              ? "border-l-4 pl-3.5"
              : layout === "classic"
                ? "pb-2.5 text-center"
                : "pb-2.5"
          }`}
          style={{
            borderColor: accent,
            borderBottomWidth:
              layout !== "modern" && styleConfig.showDividers ? "1.5px" : "0px",
          }}
        >
          <h1
            className="text-2xl font-bold tracking-tight"
            style={{ color: layout === "executive" ? accent : "#1d1d1f" }}
          >
            {resume.name || "Candidate Name"}
          </h1>
          {contactParts.length > 0 && (
            <p className="mt-1 text-[10.5px] text-[#6e6e73]">
              {contactParts.join("  |  ")}
            </p>
          )}
        </div>
      ),
    });

    for (const key of styleConfig.sectionOrder) {
      if (hidden.has(key)) continue;

      if (key === "summary" && resume.summary) {
        list.push({
          id: "summary",
          section: "summary",
          isFirstInSection: true,
          render: () => (
            <section className={sectionSpacing}>
              <h2 className={headingClass} style={{ color: accent }}>
                Professional Summary
              </h2>
              <p className="text-[#1d1d1f]">{resume.summary}</p>
            </section>
          ),
        });
      } else if (key === "skills" && resume.skills?.length) {
        const slicedSkills = resume.skills.slice(
          0,
          pageTarget === 1 ? 14 : 30
        );
        list.push({
          id: "skills",
          section: "skills",
          isFirstInSection: true,
          render: () => (
            <section className={sectionSpacing}>
              <h2 className={headingClass} style={{ color: accent }}>
                Skills
              </h2>
              {skillStyle === "inline" ? (
                <p className="text-[#1d1d1f]">{slicedSkills.join("  •  ")}</p>
              ) : skillStyle === "bullets" ? (
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
                  {slicedSkills.map((skill, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 text-[#1d1d1f]"
                    >
                      <span style={{ color: accent }}>{bulletChar}</span>
                      <span>{skill}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {slicedSkills.map((skill, idx) => (
                    <span
                      key={idx}
                      className="rounded bg-[#f5f5f7] px-2 py-0.5 text-[10px] font-medium text-[#1d1d1f]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </section>
          ),
        });
      } else if (key === "experience" && resume.experience?.length) {
        const roles = resume.experience.slice(0, pageTarget === 1 ? 3 : 6);
        roles.forEach((exp, idx) => {
          list.push({
            id: `experience-${idx}`,
            section: "experience",
            isFirstInSection: idx === 0,
            render: (showContHeading = false) => (
              <div className={idx === roles.length - 1 ? sectionSpacing : "mb-3"}>
                {(idx === 0 || showContHeading) && (
                  <h2
                    className={`mb-2 text-[11px] font-bold tracking-wider uppercase ${
                      styleConfig.showDividers
                        ? "border-b border-[#d2d2d7] pb-0.5"
                        : ""
                    }`}
                    style={{ color: accent }}
                  >
                    {showContHeading && idx > 0
                      ? "Work Experience (Continued)"
                      : "Work Experience"}
                  </h2>
                )}
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-bold text-[#1d1d1f]">{exp.title}</h3>
                  <span className="shrink-0 text-[10px] text-[#6e6e73]">
                    {exp.startDate} — {exp.endDate}
                  </span>
                </div>
                <p className="mb-1 text-[11px] font-medium text-[#424245]">
                  {exp.company}
                  {exp.location ? ` · ${exp.location}` : ""}
                </p>
                <ul className="space-y-0.5 pl-3">
                  {exp.bullets
                    ?.slice(0, pageTarget === 1 ? 3 : 8)
                    .map((b, bIdx) => (
                      <li key={bIdx} className="flex gap-1.5">
                        <span style={{ color: accent }}>{bulletChar}</span>
                        <span>{b}</span>
                      </li>
                    ))}
                </ul>
              </div>
            ),
          });
        });
      } else if (key === "projects" && resume.projects?.length) {
        const projects = resume.projects.slice(0, pageTarget === 1 ? 1 : 5);
        projects.forEach((proj, idx) => {
          list.push({
            id: `projects-${idx}`,
            section: "projects",
            isFirstInSection: idx === 0,
            render: (showContHeading = false) => (
              <div
                className={
                  idx === projects.length - 1 ? sectionSpacing : "mb-2.5"
                }
              >
                {(idx === 0 || showContHeading) && (
                  <h2 className={headingClass} style={{ color: accent }}>
                    {showContHeading && idx > 0
                      ? "Projects (Continued)"
                      : "Projects"}
                  </h2>
                )}
                <p className="font-bold text-[#1d1d1f]">
                  {proj.name}
                  {proj.technologies?.length
                    ? ` (${proj.technologies.slice(0, 5).join(", ")})`
                    : ""}
                </p>
                {proj.description && (
                  <p className="text-[#424245]">{proj.description}</p>
                )}
                {pageTarget === 2 &&
                  proj.bullets &&
                  proj.bullets.length > 0 && (
                    <ul className="mt-0.5 space-y-0.5 pl-3">
                      {proj.bullets.slice(0, 3).map((b, bIdx) => (
                        <li key={bIdx} className="flex gap-1.5">
                          <span style={{ color: accent }}>{bulletChar}</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            ),
          });
        });
      } else if (key === "education" && resume.education?.length) {
        list.push({
          id: "education",
          section: "education",
          isFirstInSection: true,
          render: () => (
            <section className={sectionSpacing}>
              <h2 className={headingClass} style={{ color: accent }}>
                Education
              </h2>
              <div className="space-y-1.5">
                {resume.education.slice(0, 3).map((edu, idx) => (
                  <div
                    key={idx}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-[#1d1d1f]">
                        {edu.degree}
                        {edu.field &&
                        !edu.degree
                          .toLowerCase()
                          .includes(edu.field.toLowerCase())
                          ? ` in ${edu.field}`
                          : ""}
                      </p>
                      <p className="text-[#424245]">{edu.institution}</p>
                    </div>
                    <span className="text-[10px] text-[#6e6e73]">
                      {edu.graduationDate || ""}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ),
        });
      } else if (key === "certifications" && resume.certifications?.length) {
        list.push({
          id: "certifications",
          section: "certifications",
          isFirstInSection: true,
          render: () => (
            <section className={sectionSpacing}>
              <h2 className={headingClass} style={{ color: accent }}>
                Certifications
              </h2>
              <ul className="space-y-0.5 pl-3">
                {(resume.certifications ?? []).slice(0, 5).map((cert, idx) => (
                  <li key={idx} className="flex gap-1.5 text-[#1d1d1f]">
                    <span style={{ color: accent }}>{bulletChar}</span>
                    <span>{cert}</span>
                  </li>
                ))}
              </ul>
            </section>
          ),
        });
      }
    }

    return list;
  }, [
    resume,
    layout,
    accent,
    styleConfig.showDividers,
    styleConfig.sectionOrder,
    hidden,
    pageTarget,
    skillStyle,
    bulletChar,
    sectionSpacing,
    headingClass,
    contactParts,
  ]);

  const containerRef = useRef<HTMLDivElement>(null);
  const measureCardRef = useRef<HTMLDivElement>(null);
  const blockRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [splitIndex, setSplitIndex] = useState<number>(blocks.length);
  const [pageHeightPx, setPageHeightPx] = useState<number>(1123);

  useLayoutEffect(() => {
    function computePagination() {
      if (pageTarget === 1) {
        setSplitIndex(blocks.length);
        return;
      }

      const cardEl = measureCardRef.current;
      if (!cardEl) return;

      const cardWidth = cardEl.offsetWidth || 794;
      const computedA4Height = Math.round(cardWidth * (1123 / 794));
      setPageHeightPx(computedA4Height);

      const cs = window.getComputedStyle(cardEl);
      const padTop = parseFloat(cs.paddingTop) || 36;
      const padBottom = parseFloat(cs.paddingBottom) || 36;
      const maxContentHeight = computedA4Height - padTop - padBottom;

      let usedHeight = 0;
      let nextSplit = blocks.length;

      for (let i = 0; i < blocks.length; i++) {
        const el = blockRefs.current[i];
        if (!el) continue;
        const h = el.getBoundingClientRect().height;
        if (i > 0 && usedHeight + h > maxContentHeight) {
          nextSplit = i;
          break;
        }
        usedHeight += h;
      }

      setSplitIndex(nextSplit);
      onSplitIndexChange?.(nextSplit);
    }

    computePagination();
    window.addEventListener("resize", computePagination);
    return () => window.removeEventListener("resize", computePagination);
  }, [
    blocks,
    pageTarget,
    paddingClass,
    sizeClass,
    leadingClass,
    fontStyle,
    onSplitIndexChange,
  ]);

  const page1Blocks = blocks.slice(0, splitIndex);
  const page2Blocks = pageTarget === 2 ? blocks.slice(splitIndex) : [];

  return (
    <div ref={containerRef} className="relative flex flex-col items-center">
      {/* Offscreen Measurement Sheet (exact width/padding/typography) */}
      <div
        ref={measureCardRef}
        aria-hidden="true"
        className={`pointer-events-none fixed -left-[9999px] top-0 w-full max-w-[794px] opacity-0 ${paddingClass} ${sizeClass} ${leadingClass}`}
        style={{ fontFamily: fontStyle }}
      >
        {blocks.map((block, idx) => (
          <div
            key={block.id}
            ref={(el) => {
              blockRefs.current[idx] = el;
            }}
            className="flow-root"
          >
            {block.render(false)}
          </div>
        ))}
      </div>

      {/* Page 1 Sheet */}
      <div
        className={`w-full max-w-[794px] rounded-2xl border border-black/10 bg-white shadow-[0_14px_44px_rgba(0,0,0,0.10)] ${paddingClass} ${sizeClass} ${leadingClass}`}
        style={{
          fontFamily: fontStyle,
          minHeight: pageTarget === 2 ? `${pageHeightPx}px` : "980px",
        }}
      >
        {page1Blocks.map((block) => (
          <div key={block.id}>{block.render(false)}</div>
        ))}
      </div>

      {/* Clean Page Gap + Page 2 Sheet */}
      {pageTarget === 2 && (
        <>
          <div className="my-4 flex w-full max-w-[794px] items-center justify-center gap-3 px-2">
            <span className="h-px flex-1 bg-black/10" />
            <span className="rounded-full border border-black/10 bg-white px-3 py-0.5 text-[10px] font-semibold tracking-wide text-[#6e6e73] shadow-2xs">
              Page 1 · Page 2
            </span>
            <span className="h-px flex-1 bg-black/10" />
          </div>

          <div
            className={`w-full max-w-[794px] rounded-2xl border border-black/10 bg-white shadow-[0_14px_44px_rgba(0,0,0,0.10)] ${paddingClass} ${sizeClass} ${leadingClass}`}
            style={{
              fontFamily: fontStyle,
              minHeight: `${pageHeightPx}px`,
            }}
          >
            {page2Blocks.length > 0 ? (
              page2Blocks.map((block, idx) => (
                <div key={block.id}>
                  {block.render(idx === 0 && !block.isFirstInSection)}
                </div>
              ))
            ) : (
              <div className="flex h-full min-h-[200px] items-center justify-center text-xs text-[#86868b]">
                Click Regenerate if you want to expand more detail onto Page 2.
              </div>
            )}
          </div>
        </>
      )}

      <p className="mt-3 text-center text-xs text-[#6e6e73]">
        A4 {pageTarget}-Page Preview · Text-selectable ATS PDF on export
      </p>
    </div>
  );
}

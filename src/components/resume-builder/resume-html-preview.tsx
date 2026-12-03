"use client";

import type {
  ParsedResume,
  ResumeLayoutId,
  ResumeStyleConfig,
} from "@/types/resume";

interface ResumeHtmlPreviewProps {
  resume: ParsedResume;
  layout: ResumeLayoutId;
  styleConfig: ResumeStyleConfig;
}

export function ResumeHtmlPreview({
  resume,
  layout,
  styleConfig,
}: ResumeHtmlPreviewProps) {
  const accent = styleConfig.accentColor || "#0071e3";

  const fontStyle =
    styleConfig.fontFamily === "Georgia"
      ? "Georgia, Times, serif"
      : styleConfig.fontFamily === "Helvetica"
        ? "Helvetica, Arial, sans-serif"
        : "Inter, -apple-system, BlinkMacSystemFont, sans-serif";

  const textSizeClass =
    styleConfig.fontSize === "compact"
      ? "text-[11px] leading-[1.35]"
      : styleConfig.fontSize === "relaxed"
        ? "text-[12.5px] leading-[1.48]"
        : "text-[11.5px] leading-[1.4]";

  const sectionSpacing =
    styleConfig.fontSize === "compact"
      ? "mb-3"
      : styleConfig.fontSize === "relaxed"
        ? "mb-5"
        : "mb-4";

  const contactParts = [
    resume.email,
    resume.phone,
    resume.location,
    resume.linkedin,
    resume.github,
    resume.website,
  ].filter(Boolean);

  const renderSection = (key: string) => {
    switch (key) {
      case "summary":
        if (!resume.summary) return null;
        return (
          <section key="summary" className={sectionSpacing}>
            <h2
              className={`mb-1.5 text-[11px] font-bold tracking-wider uppercase ${
                styleConfig.showDividers ? "border-b border-[#d2d2d7] pb-0.5" : ""
              }`}
              style={{ color: accent }}
            >
              Professional Summary
            </h2>
            <p className="text-[#1d1d1f]">{resume.summary}</p>
          </section>
        );

      case "skills":
        if (!resume.skills?.length) return null;
        return (
          <section key="skills" className={sectionSpacing}>
            <h2
              className={`mb-1.5 text-[11px] font-bold tracking-wider uppercase ${
                styleConfig.showDividers ? "border-b border-[#d2d2d7] pb-0.5" : ""
              }`}
              style={{ color: accent }}
            >
              Core Skills
            </h2>
            {layout === "minimal" || layout === "classic" ? (
              <p className="text-[#1d1d1f]">
                {resume.skills.slice(0, 20).join("  •  ")}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {resume.skills.slice(0, 20).map((skill, idx) => (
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
        );

      case "experience":
        if (!resume.experience?.length) return null;
        return (
          <section key="experience" className={sectionSpacing}>
            <h2
              className={`mb-2 text-[11px] font-bold tracking-wider uppercase ${
                styleConfig.showDividers ? "border-b border-[#d2d2d7] pb-0.5" : ""
              }`}
              style={{ color: accent }}
            >
              Experience
            </h2>
            <div className="space-y-3">
              {resume.experience.slice(0, 5).map((exp, idx) => (
                <div key={idx}>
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
                    {exp.bullets?.slice(0, 4).map((b, bIdx) => (
                      <li key={bIdx} className="flex gap-1.5">
                        <span style={{ color: accent }}>•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );

      case "projects":
        if (!resume.projects?.length) return null;
        return (
          <section key="projects" className={sectionSpacing}>
            <h2
              className={`mb-1.5 text-[11px] font-bold tracking-wider uppercase ${
                styleConfig.showDividers ? "border-b border-[#d2d2d7] pb-0.5" : ""
              }`}
              style={{ color: accent }}
            >
              Selected Projects
            </h2>
            <div className="space-y-2">
              {resume.projects.slice(0, 3).map((proj, idx) => (
                <div key={idx}>
                  <p className="font-bold text-[#1d1d1f]">
                    {proj.name}
                    {proj.technologies?.length
                      ? ` (${proj.technologies.slice(0, 4).join(", ")})`
                      : ""}
                  </p>
                  <p className="text-[#424245]">{proj.description}</p>
                </div>
              ))}
            </div>
          </section>
        );

      case "education":
        if (!resume.education?.length) return null;
        return (
          <section key="education" className={sectionSpacing}>
            <h2
              className={`mb-1.5 text-[11px] font-bold tracking-wider uppercase ${
                styleConfig.showDividers ? "border-b border-[#d2d2d7] pb-0.5" : ""
              }`}
              style={{ color: accent }}
            >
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
                      {edu.field ? ` in ${edu.field}` : ""}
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
        );

      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div
        className={`w-full max-w-[794px] rounded-2xl border border-black/10 bg-white p-9 shadow-[0_12px_40px_rgba(0,0,0,0.08)] ${textSizeClass}`}
        style={{
          fontFamily: fontStyle,
          minHeight: "1020px",
          maxHeight: "2240px",
          overflow: "hidden",
        }}
      >
        {/* Header */}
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

        {styleConfig.sectionOrder.map((sec) => renderSection(sec))}
      </div>
      <p className="mt-3 text-xs text-[#6e6e73]">
        A4 2-Page Constrained Preview · Export PDF for exact pagination
      </p>
    </div>
  );
}

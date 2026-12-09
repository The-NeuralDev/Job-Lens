import React from "react";
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { getResumeMetrics } from "@/lib/resume-layout-tokens";
import type {
  ParsedResume,
  ResumeLayoutId,
  ResumeSectionKey,
  ResumeStyleConfig,
} from "@/types/resume";

interface ResumePdfProps {
  resume: ParsedResume;
  layout: ResumeLayoutId;
  styleConfig: ResumeStyleConfig;
  pageSplitIndex?: number;
}

interface PdfBlock {
  id: string;
  isFirstInSection: boolean;
  render: (showContHeading?: boolean) => React.ReactNode;
}

const PDF_BULLET_CHAR: Record<
  NonNullable<ResumeStyleConfig["bulletStyle"]>,
  string
> = {
  dot: "•",
  dash: "-",
  square: "•",
};

function mapPdfFont(fontFamily: ResumeStyleConfig["fontFamily"]): string {
  switch (fontFamily) {
    case "Georgia":
      return "Times-Roman";
    case "Helvetica":
    case "Inter":
    default:
      return "Helvetica";
  }
}

function mapPdfBoldFont(fontFamily: ResumeStyleConfig["fontFamily"]): string {
  switch (fontFamily) {
    case "Georgia":
      return "Times-Bold";
    case "Helvetica":
    case "Inter":
    default:
      return "Helvetica-Bold";
  }
}

export function ResumePdfDocument({
  resume,
  layout,
  styleConfig,
  pageSplitIndex,
}: ResumePdfProps) {
  const baseFont = mapPdfFont(styleConfig.fontFamily);
  const boldFont = mapPdfBoldFont(styleConfig.fontFamily);
  const accent = styleConfig.accentColor || "#0071e3";
  const hidden = new Set(styleConfig.hiddenSections ?? []);
  const bulletChar = PDF_BULLET_CHAR[styleConfig.bulletStyle ?? "dot"];
  const metrics = getResumeMetrics(styleConfig);
  const pageTarget = metrics.pageTarget;
  const skillStyle =
    styleConfig.skillStyle ??
    (layout === "minimal" || layout === "classic" ? "inline" : "chips");

  const styles = StyleSheet.create({
    page: {
      fontFamily: baseFont,
      fontSize: metrics.fontSizePt,
      color: "#1d1d1f",
      paddingTop: metrics.paddingPt,
      paddingBottom: metrics.paddingPt,
      paddingHorizontal: metrics.paddingPt,
      lineHeight: metrics.lineHeight,
    },
    headerClassic: {
      borderBottomWidth: styleConfig.showDividers ? 1.1 : 0,
      borderBottomColor: accent,
      paddingBottom: 7.5,
      marginBottom: 12,
      textAlign: layout === "classic" ? "center" : "left",
    },
    headerModern: {
      borderLeftWidth: 3,
      borderLeftColor: accent,
      paddingLeft: 10.5,
      marginBottom: 12,
    },
    name: {
      fontFamily: boldFont,
      fontSize: metrics.nameSizePt,
      color: layout === "executive" ? accent : "#1d1d1f",
      marginBottom: 3,
    },
    contactRow: {
      fontSize: metrics.contactSizePt,
      color: "#6e6e73",
    },
    section: {
      marginBottom: metrics.sectionGapPt,
    },
    sectionTitle: {
      fontFamily: boldFont,
      fontSize: metrics.sectionTitleSizePt,
      color: accent,
      textTransform: "uppercase",
      letterSpacing: 0.6,
      borderBottomWidth: styleConfig.showDividers ? 0.75 : 0,
      borderBottomColor: "#d2d2d7",
      paddingBottom: 1.5,
      marginBottom: 4.5,
    },
    roleHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 1,
    },
    roleTitle: {
      fontFamily: boldFont,
      fontSize: metrics.fontSizePt,
      color: "#1d1d1f",
    },
    roleDate: {
      fontSize: 7.5,
      color: "#6e6e73",
    },
    companyLine: {
      fontSize: 8.25,
      color: "#424245",
      marginBottom: 3,
    },
    bulletRow: {
      flexDirection: "row",
      marginBottom: 1.5,
      paddingLeft: 9,
    },
    bulletDot: {
      width: 9,
      color: accent,
    },
    bulletText: {
      flex: 1,
    },
    skillsWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 4.5,
    },
    skillChip: {
      fontSize: metrics.skillChipSizePt,
      backgroundColor: "#f5f5f7",
      color: "#1d1d1f",
      paddingVertical: 1.5,
      paddingHorizontal: 6,
      borderRadius: 3,
    },
    eduRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 4.5,
    },
  });

  const contactParts = [
    resume.email,
    resume.phone,
    resume.location,
    resume.linkedin,
    resume.github,
    resume.website,
  ].filter(Boolean);

  const blocks: PdfBlock[] = [];

  // Header Block (matches ResumeHtmlPreview block 0)
  blocks.push({
    id: "header",
    isFirstInSection: true,
    render: () => (
      <View
        style={layout === "modern" ? styles.headerModern : styles.headerClassic}
      >
        <Text style={styles.name}>{resume.name || "Candidate Name"}</Text>
        {contactParts.length > 0 && (
          <Text style={styles.contactRow}>{contactParts.join("  |  ")}</Text>
        )}
      </View>
    ),
  });

  for (const key of styleConfig.sectionOrder as ResumeSectionKey[]) {
    if (hidden.has(key)) continue;

    if (key === "summary" && resume.summary) {
      blocks.push({
        id: "summary",
        isFirstInSection: true,
        render: () => (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Professional Summary</Text>
            <Text>{resume.summary}</Text>
          </View>
        ),
      });
    } else if (key === "skills" && resume.skills?.length) {
      const slicedSkills = resume.skills.slice(0, pageTarget === 1 ? 14 : 30);
      blocks.push({
        id: "skills",
        isFirstInSection: true,
        render: () => (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Skills</Text>
            {skillStyle === "inline" ? (
              <Text>{slicedSkills.join("  •  ")}</Text>
            ) : skillStyle === "bullets" ? (
              <View style={styles.skillsWrap}>
                {slicedSkills.map((skill, idx) => (
                  <Text
                    key={idx}
                    style={{
                      width: "31%",
                      fontSize: metrics.fontSizePt - 0.5,
                      marginBottom: 2,
                    }}
                  >
                    {bulletChar} {skill}
                  </Text>
                ))}
              </View>
            ) : (
              <View style={styles.skillsWrap}>
                {slicedSkills.map((skill, idx) => (
                  <Text key={idx} style={styles.skillChip}>
                    {skill}
                  </Text>
                ))}
              </View>
            )}
          </View>
        ),
      });
    } else if (key === "experience" && resume.experience?.length) {
      const roles = resume.experience.slice(0, pageTarget === 1 ? 3 : 6);
      roles.forEach((exp, idx) => {
        blocks.push({
          id: `experience-${idx}`,
          isFirstInSection: idx === 0,
          render: (showContHeading = false) => (
            <View
              style={{
                marginBottom:
                  idx === roles.length - 1 ? metrics.sectionGapPt : 9,
              }}
              wrap={false}
            >
              {(idx === 0 || showContHeading) && (
                <Text style={styles.sectionTitle}>
                  {showContHeading && idx > 0
                    ? "Work Experience (Continued)"
                    : "Work Experience"}
                </Text>
              )}
              <View style={styles.roleHeader}>
                <Text style={styles.roleTitle}>{exp.title}</Text>
                <Text style={styles.roleDate}>
                  {exp.startDate} — {exp.endDate}
                </Text>
              </View>
              <Text style={styles.companyLine}>
                {exp.company}
                {exp.location ? ` · ${exp.location}` : ""}
              </Text>
              {exp.bullets?.slice(0, pageTarget === 1 ? 3 : 8).map((b, bIdx) => (
                <View key={bIdx} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>{bulletChar}</Text>
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}
            </View>
          ),
        });
      });
    } else if (key === "projects" && resume.projects?.length) {
      const projects = resume.projects.slice(0, pageTarget === 1 ? 1 : 5);
      projects.forEach((proj, idx) => {
        blocks.push({
          id: `projects-${idx}`,
          isFirstInSection: idx === 0,
          render: (showContHeading = false) => (
            <View
              style={{
                marginBottom:
                  idx === projects.length - 1 ? metrics.sectionGapPt : 7.5,
              }}
              wrap={false}
            >
              {(idx === 0 || showContHeading) && (
                <Text style={styles.sectionTitle}>
                  {showContHeading && idx > 0
                    ? "Projects (Continued)"
                    : "Projects"}
                </Text>
              )}
              <Text style={styles.roleTitle}>
                {proj.name}
                {proj.technologies?.length
                  ? ` (${proj.technologies.slice(0, 5).join(", ")})`
                  : ""}
              </Text>
              {proj.description ? (
                <Text style={{ color: "#424245" }}>{proj.description}</Text>
              ) : null}
              {pageTarget === 2 &&
                proj.bullets?.slice(0, 3).map((b, bIdx) => (
                  <View key={bIdx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>{bulletChar}</Text>
                    <Text style={styles.bulletText}>{b}</Text>
                  </View>
                ))}
            </View>
          ),
        });
      });
    } else if (key === "education" && resume.education?.length) {
      blocks.push({
        id: "education",
        isFirstInSection: true,
        render: () => (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Education</Text>
            {resume.education.slice(0, 3).map((edu, idx) => (
              <View key={idx} style={styles.eduRow} wrap={false}>
                <View>
                  <Text style={styles.roleTitle}>
                    {edu.degree}
                    {edu.field &&
                    !edu.degree.toLowerCase().includes(edu.field.toLowerCase())
                      ? ` in ${edu.field}`
                      : ""}
                  </Text>
                  <Text style={styles.companyLine}>{edu.institution}</Text>
                </View>
                <Text style={styles.roleDate}>{edu.graduationDate || ""}</Text>
              </View>
            ))}
          </View>
        ),
      });
    } else if (key === "certifications" && resume.certifications?.length) {
      blocks.push({
        id: "certifications",
        isFirstInSection: true,
        render: () => (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Certifications</Text>
            {(resume.certifications ?? []).slice(0, 5).map((cert, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>{bulletChar}</Text>
                <Text style={styles.bulletText}>{cert}</Text>
              </View>
            ))}
          </View>
        ),
      });
    }
  }

  const hasExplicitSplit =
    pageTarget === 2 &&
    typeof pageSplitIndex === "number" &&
    pageSplitIndex > 0 &&
    pageSplitIndex < blocks.length;

  if (hasExplicitSplit) {
    const page1Blocks = blocks.slice(0, pageSplitIndex);
    const page2Blocks = blocks.slice(pageSplitIndex);

    return (
      <Document>
        <Page size="A4" style={styles.page}>
          {page1Blocks.map((b) => (
            <React.Fragment key={b.id}>{b.render(false)}</React.Fragment>
          ))}
        </Page>
        <Page size="A4" style={styles.page}>
          {page2Blocks.map((b, idx) => (
            <React.Fragment key={b.id}>
              {b.render(idx === 0 && !b.isFirstInSection)}
            </React.Fragment>
          ))}
        </Page>
      </Document>
    );
  }

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {blocks.map((b) => (
          <React.Fragment key={b.id}>{b.render(false)}</React.Fragment>
        ))}
      </Page>
    </Document>
  );
}

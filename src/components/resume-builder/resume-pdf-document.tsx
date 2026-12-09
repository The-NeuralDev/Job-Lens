import React from "react";
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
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
}: ResumePdfProps) {
  const baseFont = mapPdfFont(styleConfig.fontFamily);
  const boldFont = mapPdfBoldFont(styleConfig.fontFamily);
  const accent = styleConfig.accentColor || "#0071e3";
  const hidden = new Set(styleConfig.hiddenSections ?? []);
  const bulletChar = PDF_BULLET_CHAR[styleConfig.bulletStyle ?? "dot"];
  const pageTarget = styleConfig.pageTarget === 1 ? 1 : 2;
  const skillStyle =
    styleConfig.skillStyle ??
    (layout === "minimal" || layout === "classic" ? "inline" : "chips");

  const baseFontSize =
    styleConfig.fontSize === "compact"
      ? 9.2
      : styleConfig.fontSize === "relaxed"
        ? 11.2
        : pageTarget === 1
          ? 9.3
          : 10.4;

  const lineHeightValue =
    styleConfig.lineHeight === "tight"
      ? 1.28
      : styleConfig.lineHeight === "airy"
        ? 1.52
        : pageTarget === 1
          ? 1.35
          : 1.44;

  const paddingHorizontal =
    styleConfig.margins === "narrow"
      ? 26
      : styleConfig.margins === "wide"
        ? 48
        : 40;

  const paddingVertical =
    styleConfig.margins === "narrow"
      ? 24
      : styleConfig.margins === "wide"
        ? 44
        : pageTarget === 1
          ? 28
          : 38;

  const sectionGap =
    styleConfig.fontSize === "compact"
      ? 8
      : styleConfig.fontSize === "relaxed"
        ? 15
        : pageTarget === 1
          ? 9
          : 13;

  const styles = StyleSheet.create({
    page: {
      fontFamily: baseFont,
      fontSize: baseFontSize,
      color: "#1d1d1f",
      paddingTop: paddingVertical,
      paddingBottom: paddingVertical,
      paddingHorizontal,
      lineHeight: lineHeightValue,
    },
    headerClassic: {
      borderBottomWidth: styleConfig.showDividers ? 1.5 : 0,
      borderBottomColor: accent,
      paddingBottom: 8,
      marginBottom: 10,
      textAlign: layout === "classic" ? "center" : "left",
    },
    headerModern: {
      borderLeftWidth: 3.5,
      borderLeftColor: accent,
      paddingLeft: 10,
      marginBottom: 12,
    },
    name: {
      fontFamily: boldFont,
      fontSize: 20,
      color: layout === "executive" ? accent : "#1d1d1f",
      marginBottom: 3,
    },
    contactRow: {
      fontSize: 8.8,
      color: "#55555a",
    },
    section: {
      marginBottom: sectionGap,
    },
    sectionTitle: {
      fontFamily: boldFont,
      fontSize: 10.5,
      color: accent,
      textTransform: "uppercase",
      letterSpacing: 0.8,
      borderBottomWidth: styleConfig.showDividers ? 0.75 : 0,
      borderBottomColor: "#d2d2d7",
      paddingBottom: 2,
      marginBottom: 5,
    },
    roleHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 1,
    },
    roleTitle: {
      fontFamily: boldFont,
      fontSize: baseFontSize + 0.4,
      color: "#1d1d1f",
    },
    roleDate: {
      fontSize: 8.6,
      color: "#6e6e73",
    },
    companyLine: {
      fontSize: baseFontSize - 0.2,
      color: "#424245",
      marginBottom: 3,
    },
    bulletRow: {
      flexDirection: "row",
      marginBottom: 2,
      paddingLeft: 4,
    },
    bulletDot: {
      width: 10,
      color: accent,
    },
    bulletText: {
      flex: 1,
    },
    skillsWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 4,
    },
    skillChip: {
      fontSize: 8.5,
      backgroundColor: "#f5f5f7",
      color: "#1d1d1f",
      paddingVertical: 2,
      paddingHorizontal: 6,
      borderRadius: 3,
    },
    eduRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 4,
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

  const renderSection = (key: ResumeSectionKey) => {
    if (hidden.has(key)) return null;
    switch (key) {
      case "summary":
        if (!resume.summary) return null;
        return (
          <View key="summary" style={styles.section}>
            <Text style={styles.sectionTitle}>Professional Summary</Text>
            <Text>{resume.summary}</Text>
          </View>
        );

      case "skills":
        if (!resume.skills?.length) return null;
        return (
          <View key="skills" style={styles.section}>
            <Text style={styles.sectionTitle}>Skills</Text>
            {skillStyle === "inline" ? (
              <Text>
                {resume.skills
                  .slice(0, pageTarget === 1 ? 14 : 30)
                  .join("  •  ")}
              </Text>
            ) : skillStyle === "bullets" ? (
              <View style={styles.skillsWrap}>
                {resume.skills
                  .slice(0, pageTarget === 1 ? 14 : 30)
                  .map((skill, idx) => (
                    <Text
                      key={idx}
                      style={{
                        width: "31%",
                        fontSize: baseFontSize - 0.6,
                        marginBottom: 2,
                      }}
                    >
                      {bulletChar} {skill}
                    </Text>
                  ))}
              </View>
            ) : (
              <View style={styles.skillsWrap}>
                {resume.skills
                  .slice(0, pageTarget === 1 ? 14 : 30)
                  .map((skill, idx) => (
                  <Text key={idx} style={styles.skillChip}>
                    {skill}
                  </Text>
                ))}
              </View>
            )}
          </View>
        );

      case "experience":
        if (!resume.experience?.length) return null;
        return (
          <View key="experience" style={styles.section}>
            <Text style={styles.sectionTitle}>Work Experience</Text>
            {resume.experience
              .slice(0, pageTarget === 1 ? 3 : 6)
              .map((exp, idx) => (
                <View key={idx} style={{ marginBottom: 7 }} wrap={false}>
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
                  {exp.bullets
                    ?.slice(0, pageTarget === 1 ? 3 : 8)
                    .map((b, bIdx) => (
                      <View key={bIdx} style={styles.bulletRow}>
                        <Text style={styles.bulletDot}>{bulletChar}</Text>
                        <Text style={styles.bulletText}>{b}</Text>
                      </View>
                    ))}
                </View>
              ))}
          </View>
        );

      case "projects":
        if (!resume.projects?.length) return null;
        return (
          <View key="projects" style={styles.section}>
            <Text style={styles.sectionTitle}>Projects</Text>
            {resume.projects
              .slice(0, pageTarget === 1 ? 1 : 5)
              .map((proj, idx) => (
                <View key={idx} style={{ marginBottom: 6 }} wrap={false}>
                  <Text style={styles.roleTitle}>
                    {proj.name}
                    {proj.technologies?.length
                      ? ` (${proj.technologies.slice(0, 5).join(", ")})`
                      : ""}
                  </Text>
                  {proj.description ? <Text>{proj.description}</Text> : null}
                  {pageTarget === 2 &&
                    proj.bullets?.slice(0, 3).map((b, bIdx) => (
                      <View key={bIdx} style={styles.bulletRow}>
                        <Text style={styles.bulletDot}>{bulletChar}</Text>
                        <Text style={styles.bulletText}>{b}</Text>
                      </View>
                    ))}
                </View>
              ))}
          </View>
        );

      case "education":
        if (!resume.education?.length) return null;
        return (
          <View key="education" style={styles.section}>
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
        );

      case "certifications":
        if (!resume.certifications?.length) return null;
        return (
          <View key="certifications" style={styles.section}>
            <Text style={styles.sectionTitle}>Certifications</Text>
            {resume.certifications.slice(0, 5).map((cert, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>{bulletChar}</Text>
                <Text style={styles.bulletText}>{cert}</Text>
              </View>
            ))}
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View
          style={
            layout === "modern" ? styles.headerModern : styles.headerClassic
          }
        >
          <Text style={styles.name}>{resume.name || "Candidate"}</Text>
          {contactParts.length > 0 && (
            <Text style={styles.contactRow}>{contactParts.join("  |  ")}</Text>
          )}
        </View>

        {styleConfig.sectionOrder.map((sec) => renderSection(sec))}
      </Page>
    </Document>
  );
}

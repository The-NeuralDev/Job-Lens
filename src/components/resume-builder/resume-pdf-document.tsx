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
  ResumeStyleConfig,
} from "@/types/resume";

interface ResumePdfProps {
  resume: ParsedResume;
  layout: ResumeLayoutId;
  styleConfig: ResumeStyleConfig;
}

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

  const baseFontSize =
    styleConfig.fontSize === "compact"
      ? 9.2
      : styleConfig.fontSize === "relaxed"
        ? 10.4
        : 9.8;

  const sectionGap =
    styleConfig.fontSize === "compact"
      ? 8
      : styleConfig.fontSize === "relaxed"
        ? 13
        : 10;

  const styles = StyleSheet.create({
    page: {
      fontFamily: baseFont,
      fontSize: baseFontSize,
      color: "#1d1d1f",
      paddingTop: 32,
      paddingBottom: 32,
      paddingHorizontal: 36,
      lineHeight: 1.38,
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

  const renderSection = (key: string) => {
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
            <Text style={styles.sectionTitle}>Core Skills</Text>
            {layout === "minimal" || layout === "classic" ? (
              <Text>{resume.skills.slice(0, 20).join("  •  ")}</Text>
            ) : (
              <View style={styles.skillsWrap}>
                {resume.skills.slice(0, 20).map((skill, idx) => (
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
            <Text style={styles.sectionTitle}>Experience</Text>
            {resume.experience.slice(0, 5).map((exp, idx) => (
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
                {exp.bullets?.slice(0, 4).map((b, bIdx) => (
                  <View key={bIdx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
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
            <Text style={styles.sectionTitle}>Selected Projects</Text>
            {resume.projects.slice(0, 3).map((proj, idx) => (
              <View key={idx} style={{ marginBottom: 5 }} wrap={false}>
                <Text style={styles.roleTitle}>
                  {proj.name}
                  {proj.technologies?.length
                    ? ` (${proj.technologies.slice(0, 4).join(", ")})`
                    : ""}
                </Text>
                <Text>{proj.description}</Text>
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
                    {edu.field ? ` in ${edu.field}` : ""}
                  </Text>
                  <Text style={styles.companyLine}>{edu.institution}</Text>
                </View>
                <Text style={styles.roleDate}>{edu.graduationDate || ""}</Text>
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

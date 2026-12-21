import React from "react";
import { Document, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Block, EntryBlock, Resume } from "@/lib/schema/resume";
import {
  formatContactItems,
  formatDateRange,
  formatEntrySubtitle,
  formatEntryTitle,
  formatSectionTitle,
  parseInlineRuns,
} from "@/lib/render/layout";

const PT_PER_INCH = 72;
const BULLET_INDENT_PT = 0.2 * PT_PER_INCH; // 14.4 pt
const BULLET_HANG_PT = 0.15 * PT_PER_INCH; // 10.8 pt

function renderInlineText(text: string) {
  const runs = parseInlineRuns(text);
  if (runs.length === 0) return null;

  return runs.map((run, idx) => {
    const fontWeight = run.bold ? 700 : 400;
    const fontStyle = run.italic ? "italic" : "normal";
    if (!run.bold && !run.italic && !run.underline) {
      return <React.Fragment key={idx}>{run.text}</React.Fragment>;
    }
    return (
      <Text key={idx} style={{ fontWeight, fontStyle, ...(run.underline ? { textDecoration: "underline" as const } : {}) }}>
        {run.text}
      </Text>
    );
  });
}

type ResumeDocumentProps = {
  resume: Resume;
  fontFamily: string;
};

export function ResumeDocument({ resume, fontFamily }: ResumeDocumentProps) {
  const { header, style, sections } = resume;
  const marginPt = style.marginIn * PT_PER_INCH;
  const contactItems = formatContactItems(header);
  const gap = (em: number) => em * style.bodySize;

  const styles = StyleSheet.create({
    page: {
      fontFamily,
      fontSize: style.bodySize,
      lineHeight: style.lineHeight,
      color: "#111111",
      paddingTop: marginPt,
      paddingBottom: marginPt,
      paddingLeft: marginPt,
      paddingRight: marginPt,
      backgroundColor: "#FFFFFF",
    },
    header: {
      marginBottom: gap(style.itemGap),
      alignItems: "center",
    },
    name: {
      fontSize: style.nameSize,
      lineHeight: 1.25,
      fontWeight: 700,
      textAlign: "center",
      marginBottom: gap(0.3),
    },
    headline: {
      fontSize: style.bodySize,
      textAlign: "center",
      marginBottom: gap(0.2),
    },
    contactRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      textAlign: "center",
      fontSize: style.bodySize,
    },
    contactLink: {
      color: "#111111",
      textDecoration: "none",
    },
    section: {
      marginTop: gap(style.sectionGap),
    },
    sectionTitle: {
      fontSize: style.headingSize,
      fontWeight: 700,
      borderBottomWidth: 0.75,
      borderBottomColor: "#111111",
      borderBottomStyle: "solid",
      paddingBottom: gap(0.15),
      marginBottom: gap(0.3),
    },
    paragraph: {
      textAlign: style.align,
      marginBottom: gap(style.bulletGap),
    },
    subheading: {
      fontWeight: 700,
      fontSize: style.bodySize,
      marginTop: gap(0.2),
      marginBottom: gap(0.1),
    },
    bulletRow: {
      flexDirection: "row",
      paddingLeft: BULLET_INDENT_PT,
      marginBottom: gap(style.bulletGap),
    },
    bulletSymbol: {
      width: BULLET_HANG_PT,
      flexShrink: 0,
    },
    bulletText: {
      flex: 1,
      textAlign: style.align,
    },
    labeledUnbulleted: {
      marginBottom: gap(style.bulletGap),
      textAlign: "left",
    },
    labeledBulletedText: {
      flex: 1,
      textAlign: "left",
    },
    entryContainer: {
      marginBottom: gap(style.itemGap),
    },
    entryHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    entryTitle: {
      fontWeight: 700,
      flex: 1,
      paddingRight: 8,
    },
    entryDate: {
      flexShrink: 0,
      textAlign: "right",
    },
    entrySubtitle: {
      fontStyle: "italic",
      marginBottom: gap(style.bulletGap),
    },
  });

  const renderBullet = (id: string, text: string) => (
    <View key={id} style={styles.bulletRow} wrap={false}>
      <Text style={styles.bulletSymbol}>•</Text>
      <Text style={styles.bulletText}>{renderInlineText(text)}</Text>
    </View>
  );

  const renderEntry = (entry: EntryBlock) => {
    const titleText = formatEntryTitle(entry.title, entry.organization);
    const dateText = formatDateRange(
      entry.start,
      entry.end,
      entry.current,
      style.dateFormat,
      style.locale
    );
    const subtitleText = formatEntrySubtitle(entry.subtitle, entry.location);
    const firstBullet = entry.bullets[0];
    const restBullets = entry.bullets.slice(1);

    return (
      <View key={entry.id} style={styles.entryContainer}>
        <View wrap={false}>
          <View style={styles.entryHeaderRow}>
            <Text style={styles.entryTitle}>{titleText}</Text>
            {dateText ? <Text style={styles.entryDate}>{dateText}</Text> : null}
          </View>
          {subtitleText ? <Text style={styles.entrySubtitle}>{subtitleText}</Text> : null}
          {firstBullet ? renderBullet(firstBullet.id, firstBullet.text) : null}
        </View>
        {restBullets.map((bul) => renderBullet(bul.id, bul.text))}
      </View>
    );
  };

  const renderBlock = (block: Block) => {
    switch (block.type) {
      case "paragraph":
        return (
          <Text key={block.id} style={styles.paragraph}>
            {renderInlineText(block.text)}
          </Text>
        );
      case "bullet":
        return renderBullet(block.id, block.text);
      case "subheading":
        return (
          <Text key={block.id} style={styles.subheading} minPresenceAhead={24}>
            {block.text}
          </Text>
        );
      case "labeledLine":
        if (block.bulleted) {
          return (
            <View key={block.id} style={styles.bulletRow} wrap={false}>
              <Text style={styles.bulletSymbol}>•</Text>
              <Text style={styles.labeledBulletedText}>
                {block.label ? <Text style={{ fontWeight: 700 }}>{block.label}: </Text> : null}
                {renderInlineText(block.value)}
              </Text>
            </View>
          );
        }
        return (
          <Text key={block.id} style={styles.labeledUnbulleted}>
            {block.label ? <Text style={{ fontWeight: 700 }}>{block.label}: </Text> : null}
            {renderInlineText(block.value)}
          </Text>
        );
      case "entry":
        return renderEntry(block);
    }
  };

  const visibleSections = sections.filter((s) => s.visible);

  return (
    <Document title={header.fullName || resume.name || "CV"} author={header.fullName || undefined}>
      <Page size={style.paper} style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>{header.fullName || "Nama Lengkap"}</Text>
          {header.headline?.trim() ? (
            <Text style={styles.headline}>{header.headline.trim()}</Text>
          ) : null}
          {contactItems.length > 0 ? (
            <View style={styles.contactRow}>
              {contactItems.map((item, idx) => (
                <React.Fragment key={`${item.text}-${idx}`}>
                  {idx > 0 ? <Text> | </Text> : null}
                  {item.href ? (
                    <Link src={item.href} style={styles.contactLink}>
                      {item.text}
                    </Link>
                  ) : (
                    <Text>{item.text}</Text>
                  )}
                </React.Fragment>
              ))}
            </View>
          ) : null}
        </View>

        {visibleSections.map((section) => {
          const [firstBlock, ...restBlocks] = section.blocks;
          return (
            <View key={section.id} style={styles.section}>
              <View minPresenceAhead={36}>
                <Text style={styles.sectionTitle}>
                  {formatSectionTitle(section.title, style.headingCase)}
                </Text>
              </View>
              {firstBlock ? renderBlock(firstBlock) : null}
              {restBlocks.map((block) => renderBlock(block))}
            </View>
          );
        })}
      </Page>
    </Document>
  );
}

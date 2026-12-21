import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  LevelFormat,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
  type ParagraphChild,
} from "docx";
import type { Block, EntryBlock, Resume } from "@/lib/schema/resume";
import { FONT_METAS } from "@/lib/schema/fonts";
import {
  formatContactItems,
  formatDateRange,
  formatEntrySubtitle,
  formatEntryTitle,
  formatSectionTitle,
  parseInlineRuns,
} from "@/lib/render/layout";

const TWIP_PER_IN = 1440;
const PAGE_TWIPS = {
  A4: { width: 11906, height: 16838 },
  LETTER: { width: 12240, height: 15840 },
} as const;
const BULLET_REF = "cobi-bullets";

export async function buildResumeDocxBlob(resume: Resume): Promise<Blob> {
  const { header, style, sections } = resume;
  const font = FONT_METAS[style.font].docxName;
  const bodyHalfPt = Math.round(style.bodySize * 2);
  const margin = Math.round(style.marginIn * TWIP_PER_IN);
  const page = PAGE_TWIPS[style.paper];
  const textWidth = page.width - 2 * margin;
  const line = Math.round(style.lineHeight * 240);
  const tw = (em: number) => Math.round(em * style.bodySize * 20); // em of body size -> twips
  const align = style.align === "justify" ? AlignmentType.JUSTIFIED : AlignmentType.LEFT;

  const run = (text: string, o: { bold?: boolean; italics?: boolean; underline?: boolean; size?: number } = {}) =>
    new TextRun({ text, bold: o.bold, italics: o.italics, underline: o.underline ? {} : undefined, size: o.size });

  const inline = (text: string, extra: { bold?: boolean } = {}): TextRun[] =>
    parseInlineRuns(text).map((r) => run(r.text, { bold: r.bold || extra.bold, italics: r.italic, underline: r.underline }));

  const bullet = (children: ParagraphChild[], keepNext = false) =>
    new Paragraph({
      numbering: { reference: BULLET_REF, level: 0 },
      alignment: align,
      keepNext,
      spacing: { after: tw(style.bulletGap) },
      children,
    });

  const entry = (e: EntryBlock): Paragraph[] => {
    const date = formatDateRange(e.start, e.end, e.current, style.dateFormat, style.locale);
    const sub = formatEntrySubtitle(e.subtitle, e.location);
    const out: Paragraph[] = [
      new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: textWidth }],
        keepNext: true,
        spacing: { before: tw(style.itemGap) },
        children: [run(formatEntryTitle(e.title, e.organization), { bold: true }), ...(date ? [run(`\t${date}`)] : [])],
      }),
    ];
    if (sub) {
      out.push(new Paragraph({ keepNext: e.bullets.length > 0, spacing: { after: tw(style.bulletGap) }, children: [run(sub, { italics: true })] }));
    }
    e.bullets.forEach((b, i) => out.push(bullet(inline(b.text), i === 0 && e.bullets.length > 1)));
    return out;
  };

  const block = (b: Block): Paragraph[] => {
    switch (b.type) {
      case "paragraph":
        return [new Paragraph({ alignment: align, spacing: { after: tw(style.bulletGap) }, children: inline(b.text) })];
      case "bullet":
        return [bullet(inline(b.text))];
      case "subheading":
        return [new Paragraph({ keepNext: true, spacing: { before: tw(0.2), after: tw(0.1) }, children: [run(b.text, { bold: true })] })];
      case "labeledLine": {
        const children = [...(b.label ? [run(`${b.label}: `, { bold: true })] : []), ...inline(b.value)];
        return b.bulleted
          ? [bullet(children)]
          : [new Paragraph({ spacing: { after: tw(style.bulletGap) }, children })];
      }
      case "entry":
        return entry(b);
    }
  };

  const contact: ParagraphChild[] = [];
  formatContactItems(header).forEach((item, i) => {
    if (i > 0) contact.push(run(" | "));
    contact.push(
      item.href
        ? new ExternalHyperlink({ link: item.href, children: [run(item.text)] })
        : run(item.text)
    );
  });

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: tw(0.3), line: Math.round(style.nameSize * 1.25 * 20), lineRule: "exact" },
      children: [run(header.fullName || "Nama Lengkap", { bold: true, size: Math.round(style.nameSize * 2) })],
    }),
  ];
  if (header.headline?.trim()) {
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [run(header.headline.trim())] }));
  }
  if (contact.length) {
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: contact }));
  }

  for (const section of sections.filter((s) => s.visible)) {
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: tw(style.sectionGap), after: tw(0.3) },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 1, color: "111111" } },
        children: [run(formatSectionTitle(section.title, style.headingCase), { bold: true, size: Math.round(style.headingSize * 2) })],
      })
    );
    for (const b of section.blocks) children.push(...block(b));
  }

  const doc = new Document({
    title: header.fullName || resume.name || "CV",
    creator: header.fullName || "Cobi",
    styles: {
      default: {
        document: {
          run: { font, size: bodyHalfPt, color: "111111" },
          paragraph: { spacing: { line, after: 0 } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: BULLET_REF,
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 504, hanging: 216 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: page.width, height: page.height },
            margin: { top: margin, bottom: margin, left: margin, right: margin },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

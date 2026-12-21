import { z } from "zod";

export const FontIdSchema = z.preprocess(
  (v) => (v === "carlito" ? "calibri" : v), // CV lama yang memakai pengganti Calibri
  z.enum([
  "calibri",
  "arimo",
  "tinos",
  "caladea",
  "gelasio",
  "inter",
  "source-sans",
  "eb-garamond",
  ])
);

export type FontId = "calibri" | "arimo" | "tinos" | "caladea" | "gelasio" | "inter" | "source-sans" | "eb-garamond";

export const HeaderLinkSchema = z.object({
  label: z.string().optional(),
  url: z.string(),
});

export type HeaderLink = z.infer<typeof HeaderLinkSchema>;

export const HeaderSchema = z.object({
  fullName: z.string(),
  headline: z.string().optional(),
  location: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  links: z.array(HeaderLinkSchema),
});

export type Header = z.infer<typeof HeaderSchema>;

export const StyleSchema = z.object({
  font: FontIdSchema,
  bodySize: z.number().min(9).max(12),
  nameSize: z.number().min(14).max(22),
  headingSize: z.number().min(10).max(13),
  align: z.enum(["left", "justify"]),
  lineHeight: z.number().min(1.0).max(1.8),
  // spacing in multiples of the body font size
  sectionGap: z.number().min(0.2).max(2).default(0.7),
  itemGap: z.number().min(0).max(1.5).default(0.3),
  bulletGap: z.number().min(0).max(0.8).default(0.15),
  marginIn: z.number().min(0.5).max(1.0),
  paper: z.enum(["A4", "LETTER"]),
  dateFormat: z.enum(["MMM YYYY", "MM/YYYY", "MMMM YYYY"]),
  locale: z.enum(["en", "id"]),
  headingCase: z.enum(["upper", "title"]),
});

export type ResumeStyle = z.infer<typeof StyleSchema>;

export const EntryBulletSchema = z.object({
  id: z.string().min(1),
  text: z.string(),
});

export type EntryBullet = z.infer<typeof EntryBulletSchema>;

export const ParagraphBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("paragraph"),
  text: z.string(),
});

export const BulletBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("bullet"),
  text: z.string(),
});

export const SubheadingBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("subheading"),
  text: z.string(),
});

export const LabeledLineBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("labeledLine"),
  label: z.string(),
  value: z.string(),
  bulleted: z.boolean(),
});

export const EntryBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("entry"),
  title: z.string(),
  organization: z.string().optional(),
  location: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  current: z.boolean(),
  subtitle: z.string().optional(),
  bullets: z.array(EntryBulletSchema),
});

export const BlockSchema = z.discriminatedUnion("type", [
  ParagraphBlockSchema,
  BulletBlockSchema,
  SubheadingBlockSchema,
  LabeledLineBlockSchema,
  EntryBlockSchema,
]);

export type Block = z.infer<typeof BlockSchema>;
export type EntryBlock = z.infer<typeof EntryBlockSchema>;
export type LabeledLineBlock = z.infer<typeof LabeledLineBlockSchema>;

export const SectionSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  visible: z.boolean(),
  blocks: z.array(BlockSchema),
});

export type Section = z.infer<typeof SectionSchema>;

export const ResumeSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  name: z.string(),
  updatedAt: z.string(),
  header: HeaderSchema,
  style: StyleSchema,
  sections: z.array(SectionSchema),
});

export type Resume = z.infer<typeof ResumeSchema>;

export function parseResume(data: unknown): Resume {
  return ResumeSchema.parse(data);
}

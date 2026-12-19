import type { Block, ResumeStyle, Section } from "./resume";

export function createId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const DEFAULT_STYLE: ResumeStyle = {
  font: "carlito",
  bodySize: 10,
  nameSize: 16,
  headingSize: 10.5,
  align: "left",
  lineHeight: 1.15,
  sectionGap: 0.7,
  itemGap: 0.3,
  bulletGap: 0.15,
  marginIn: 0.65,
  paper: "A4",
  dateFormat: "MMM YYYY",
  locale: "en",
  headingCase: "upper",
};

export type SectionTemplateId =
  | "summary"
  | "experience"
  | "education"
  | "projects"
  | "skills"
  | "organisations"
  | "certifications"
  | "custom";

export type SectionTemplate = {
  id: SectionTemplateId;
  label: string;
  defaultTitle: string;
  createBlocks: () => Block[];
};

export const SECTION_TEMPLATES: SectionTemplate[] = [
  {
    id: "summary",
    label: "Summary",
    defaultTitle: "Summary",
    createBlocks: () => [
      {
        id: createId("blk"),
        type: "paragraph",
        text: "",
      },
    ],
  },
  {
    id: "experience",
    label: "Work Experience",
    defaultTitle: "Work Experience",
    createBlocks: () => [
      {
        id: createId("blk"),
        type: "entry",
        title: "",
        organization: "",
        location: "",
        start: "",
        end: "",
        current: false,
        subtitle: "",
        bullets: [{ id: createId("bul"), text: "" }],
      },
    ],
  },
  {
    id: "education",
    label: "Education",
    defaultTitle: "Education",
    createBlocks: () => [
      {
        id: createId("blk"),
        type: "entry",
        title: "",
        organization: "",
        location: "",
        start: "",
        end: "",
        current: false,
        subtitle: "",
        bullets: [],
      },
    ],
  },
  {
    id: "projects",
    label: "Projects",
    defaultTitle: "Projects",
    createBlocks: () => [
      {
        id: createId("blk"),
        type: "entry",
        title: "",
        organization: "",
        location: "",
        start: "",
        end: "",
        current: false,
        subtitle: "",
        bullets: [{ id: createId("bul"), text: "" }],
      },
    ],
  },
  {
    id: "skills",
    label: "Skills",
    defaultTitle: "Skills, Achievements & Other Experience",
    createBlocks: () => [
      {
        id: createId("blk"),
        type: "subheading",
        text: "Hard Skills/Technical:",
      },
      {
        id: createId("blk"),
        type: "labeledLine",
        label: "Programming Languages",
        value: "",
        bulleted: true,
      },
      {
        id: createId("blk"),
        type: "labeledLine",
        label: "Frameworks & Libraries",
        value: "",
        bulleted: true,
      },
    ],
  },
  {
    id: "organisations",
    label: "Organisations",
    defaultTitle: "Organisations",
    createBlocks: () => [
      {
        id: createId("blk"),
        type: "entry",
        title: "",
        organization: "",
        location: "",
        start: "",
        end: "",
        current: false,
        subtitle: "",
        bullets: [{ id: createId("bul"), text: "" }],
      },
    ],
  },
  {
    id: "certifications",
    label: "Certifications & Achievements",
    defaultTitle: "Certifications & Achievements",
    createBlocks: () => [
      {
        id: createId("blk"),
        type: "bullet",
        text: "",
      },
    ],
  },
  {
    id: "custom",
    label: "Custom",
    defaultTitle: "Custom Section",
    createBlocks: () => [
      {
        id: createId("blk"),
        type: "paragraph",
        text: "",
      },
    ],
  },
];

export const SKILL_CATEGORY_SUGGESTIONS = [
  "Languages",
  "Frontend",
  "Backend & APIs",
  "Databases",
  "Cloud & DevOps",
  "Testing",
  "AI Tooling",
  "Tools",
] as const;

export function createSectionFromTemplate(templateId: SectionTemplateId): Section {
  const tpl =
    SECTION_TEMPLATES.find((t) => t.id === templateId) ??
    SECTION_TEMPLATES[SECTION_TEMPLATES.length - 1];
  return {
    id: createId("sec"),
    title: tpl.defaultTitle,
    visible: true,
    blocks: tpl.createBlocks(),
  };
}

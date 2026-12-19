import { create } from "zustand";
import { arrayMove } from "@dnd-kit/sortable";
import {
  ResumeSchema,
  type Block,
  type EntryBlock,
  type Header,
  type HeaderLink,
  type Resume,
  type ResumeStyle,
  type Section,
} from "@/lib/schema/resume";
import {
  createId,
  createSectionFromTemplate,
  type SectionTemplateId,
} from "@/lib/schema/templates";
import kevinFixture from "@/fixtures/kevin-v13-swe.json";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export function getInitialResume(): Resume {
  return ResumeSchema.parse(kevinFixture);
}

function cloneBlockWithNewIds(block: Block): Block {
  if (block.type === "entry") {
    return {
      ...block,
      id: createId("blk"),
      bullets: block.bullets.map((b) => ({ ...b, id: createId("bul") })),
    };
  }
  return {
    ...block,
    id: createId("blk"),
  };
}

function createEmptyBlock(type: Block["type"]): Block {
  const id = createId("blk");
  switch (type) {
    case "paragraph":
      return { id, type: "paragraph", text: "" };
    case "bullet":
      return { id, type: "bullet", text: "" };
    case "subheading":
      return { id, type: "subheading", text: "" };
    case "labeledLine":
      return { id, type: "labeledLine", label: "", value: "", bulleted: true };
    case "entry":
      return {
        id,
        type: "entry",
        title: "",
        organization: "",
        location: "",
        start: "",
        end: "",
        current: false,
        subtitle: "",
        bullets: [{ id: createId("bul"), text: "" }],
      };
  }
}

export type ResumeStoreState = {
  resume: Resume;
  saveStatus: SaveStatus;
  hydrated: boolean;

  setSaveStatus: (status: SaveStatus) => void;
  setHydrated: (hydrated: boolean) => void;
  setResume: (resume: Resume) => void;
  loadResume: (resume: Resume) => void;
  resetToDefault: () => void;

  updateName: (name: string) => void;
  updateHeader: (patch: Partial<Header>) => void;
  addHeaderLink: () => void;
  updateHeaderLink: (index: number, patch: Partial<HeaderLink>) => void;
  removeHeaderLink: (index: number) => void;

  updateStyle: (patch: Partial<ResumeStyle>) => void;

  addSection: (templateId: SectionTemplateId) => Section;
  removeSection: (sectionId: string) => void;
  restoreSection: (section: Section, index: number) => void;
  renameSection: (sectionId: string, title: string) => void;
  toggleSectionVisibility: (sectionId: string) => void;
  duplicateSection: (sectionId: string) => Section | null;
  reorderSections: (activeId: string, overId: string) => void;
  moveSection: (sectionId: string, direction: "up" | "down") => void;

  addBlock: (sectionId: string, type: Block["type"]) => Block | null;
  addSkillCategory: (sectionId: string, label: string) => Block | null;
  updateBlock: (sectionId: string, blockId: string, updater: (block: Block) => Block) => void;
  removeBlock: (sectionId: string, blockId: string) => void;
  reorderBlocks: (sectionId: string, activeId: string, overId: string) => void;
  moveBlock: (sectionId: string, blockId: string, direction: "up" | "down") => void;

  addEntryBullet: (sectionId: string, blockId: string, afterBulletId?: string) => string | null;
  updateEntryBullet: (sectionId: string, blockId: string, bulletId: string, text: string) => void;
  removeEntryBullet: (sectionId: string, blockId: string, bulletId: string) => void;
  reorderEntryBullets: (sectionId: string, blockId: string, activeId: string, overId: string) => void;
  moveEntryBullet: (
    sectionId: string,
    blockId: string,
    bulletId: string,
    direction: "up" | "down"
  ) => void;
};

function touchResume(resume: Resume): Resume {
  return {
    ...resume,
    updatedAt: new Date().toISOString(),
  };
}

export function createResumeStore(initialResume?: Resume) {
  return create<ResumeStoreState>((set, get) => ({
    resume: initialResume ?? getInitialResume(),
    saveStatus: "idle",
    hydrated: false,

    setSaveStatus: (saveStatus) => set({ saveStatus }),
    setHydrated: (hydrated) => set({ hydrated }),

    setResume: (resume) => set({ resume: touchResume(resume) }),

    loadResume: (resume) =>
      set({
        resume: touchResume(ResumeSchema.parse(resume)),
        saveStatus: "saving",
      }),

    resetToDefault: () => set({ resume: touchResume(getInitialResume()) }),

    updateName: (name) =>
      set((state) => ({
        resume: touchResume({ ...state.resume, name }),
      })),

    updateHeader: (patch) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          header: { ...state.resume.header, ...patch },
        }),
      })),

    addHeaderLink: () =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          header: {
            ...state.resume.header,
            links: [...state.resume.header.links, { label: "", url: "" }],
          },
        }),
      })),

    updateHeaderLink: (index, patch) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          header: {
            ...state.resume.header,
            links: state.resume.header.links.map((link, i) =>
              i === index ? { ...link, ...patch } : link
            ),
          },
        }),
      })),

    removeHeaderLink: (index) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          header: {
            ...state.resume.header,
            links: state.resume.header.links.filter((_, i) => i !== index),
          },
        }),
      })),

    updateStyle: (patch) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          style: { ...state.resume.style, ...patch },
        }),
      })),

    addSection: (templateId) => {
      const newSection = createSectionFromTemplate(templateId);
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: [...state.resume.sections, newSection],
        }),
      }));
      return newSection;
    },

    removeSection: (sectionId) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.filter((s) => s.id !== sectionId),
        }),
      })),

    restoreSection: (section, index) =>
      set((state) => {
        const next = [...state.resume.sections];
        const clamped = Math.max(0, Math.min(index, next.length));
        next.splice(clamped, 0, section);
        return {
          resume: touchResume({
            ...state.resume,
            sections: next,
          }),
        };
      }),

    renameSection: (sectionId, title) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) =>
            s.id === sectionId ? { ...s, title } : s
          ),
        }),
      })),

    toggleSectionVisibility: (sectionId) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) =>
            s.id === sectionId ? { ...s, visible: !s.visible } : s
          ),
        }),
      })),

    duplicateSection: (sectionId) => {
      const sections = get().resume.sections;
      const idx = sections.findIndex((s) => s.id === sectionId);
      if (idx === -1) return null;

      const source = sections[idx];
      const copy: Section = {
        id: createId("sec"),
        title: `${source.title} (Copy)`,
        visible: source.visible,
        blocks: source.blocks.map(cloneBlockWithNewIds),
      };

      const next = [...sections];
      next.splice(idx + 1, 0, copy);
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: next,
        }),
      }));
      return copy;
    },

    reorderSections: (activeId, overId) =>
      set((state) => {
        if (activeId === overId) return state;
        const oldIndex = state.resume.sections.findIndex((s) => s.id === activeId);
        const newIndex = state.resume.sections.findIndex((s) => s.id === overId);
        if (oldIndex === -1 || newIndex === -1) return state;
        return {
          resume: touchResume({
            ...state.resume,
            sections: arrayMove(state.resume.sections, oldIndex, newIndex),
          }),
        };
      }),

    moveSection: (sectionId, direction) =>
      set((state) => {
        const idx = state.resume.sections.findIndex((s) => s.id === sectionId);
        if (idx === -1) return state;
        const targetIdx = direction === "up" ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= state.resume.sections.length) return state;
        return {
          resume: touchResume({
            ...state.resume,
            sections: arrayMove(state.resume.sections, idx, targetIdx),
          }),
        };
      }),

    addBlock: (sectionId, type) => {
      const sectionExists = get().resume.sections.some((s) => s.id === sectionId);
      if (!sectionExists) return null;
      const newBlock = createEmptyBlock(type);
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) =>
            s.id === sectionId ? { ...s, blocks: [...s.blocks, newBlock] } : s
          ),
        }),
      }));
      return newBlock;
    },

    addSkillCategory: (sectionId, label) => {
      const sectionExists = get().resume.sections.some((s) => s.id === sectionId);
      if (!sectionExists) return null;
      const newBlock: Block = {
        id: createId("blk"),
        type: "labeledLine",
        label,
        value: "",
        bulleted: true,
      };
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) =>
            s.id === sectionId ? { ...s, blocks: [...s.blocks, newBlock] } : s
          ),
        }),
      }));
      return newBlock;
    },

    updateBlock: (sectionId, blockId, updater) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) =>
            s.id === sectionId
              ? {
                  ...s,
                  blocks: s.blocks.map((b) => (b.id === blockId ? updater(b) : b)),
                }
              : s
          ),
        }),
      })),

    removeBlock: (sectionId, blockId) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) =>
            s.id === sectionId
              ? { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) }
              : s
          ),
        }),
      })),

    reorderBlocks: (sectionId, activeId, overId) =>
      set((state) => {
        if (activeId === overId) return state;
        return {
          resume: touchResume({
            ...state.resume,
            sections: state.resume.sections.map((s) => {
              if (s.id !== sectionId) return s;
              const oldIndex = s.blocks.findIndex((b) => b.id === activeId);
              const newIndex = s.blocks.findIndex((b) => b.id === overId);
              if (oldIndex === -1 || newIndex === -1) return s;
              return { ...s, blocks: arrayMove(s.blocks, oldIndex, newIndex) };
            }),
          }),
        };
      }),

    moveBlock: (sectionId, blockId, direction) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) => {
            if (s.id !== sectionId) return s;
            const idx = s.blocks.findIndex((b) => b.id === blockId);
            if (idx === -1) return s;
            const targetIdx = direction === "up" ? idx - 1 : idx + 1;
            if (targetIdx < 0 || targetIdx >= s.blocks.length) return s;
            return { ...s, blocks: arrayMove(s.blocks, idx, targetIdx) };
          }),
        }),
      })),

    addEntryBullet: (sectionId, blockId, afterBulletId) => {
      const newBulletId = createId("bul");
      let added = false;

      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) => {
            if (s.id !== sectionId) return s;
            return {
              ...s,
              blocks: s.blocks.map((b) => {
                if (b.id !== blockId || b.type !== "entry") return b;
                added = true;
                const bullets = [...b.bullets];
                const newBullet = { id: newBulletId, text: "" };
                if (afterBulletId) {
                  const idx = bullets.findIndex((bul) => bul.id === afterBulletId);
                  if (idx !== -1) {
                    bullets.splice(idx + 1, 0, newBullet);
                    return { ...b, bullets };
                  }
                }
                bullets.push(newBullet);
                return { ...b, bullets };
              }),
            };
          }),
        }),
      }));

      return added ? newBulletId : null;
    },

    updateEntryBullet: (sectionId, blockId, bulletId, text) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) => {
            if (s.id !== sectionId) return s;
            return {
              ...s,
              blocks: s.blocks.map((b) => {
                if (b.id !== blockId || b.type !== "entry") return b;
                return {
                  ...b,
                  bullets: b.bullets.map((bul) =>
                    bul.id === bulletId ? { ...bul, text } : bul
                  ),
                };
              }),
            };
          }),
        }),
      })),

    removeEntryBullet: (sectionId, blockId, bulletId) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) => {
            if (s.id !== sectionId) return s;
            return {
              ...s,
              blocks: s.blocks.map((b) => {
                if (b.id !== blockId || b.type !== "entry") return b;
                return {
                  ...b,
                  bullets: b.bullets.filter((bul) => bul.id !== bulletId),
                };
              }),
            };
          }),
        }),
      })),

    reorderEntryBullets: (sectionId, blockId, activeId, overId) =>
      set((state) => {
        if (activeId === overId) return state;
        return {
          resume: touchResume({
            ...state.resume,
            sections: state.resume.sections.map((s) => {
              if (s.id !== sectionId) return s;
              return {
                ...s,
                blocks: s.blocks.map((b) => {
                  if (b.id !== blockId || b.type !== "entry") return b;
                  const oldIndex = b.bullets.findIndex((bul) => bul.id === activeId);
                  const newIndex = b.bullets.findIndex((bul) => bul.id === overId);
                  if (oldIndex === -1 || newIndex === -1) return b;
                  return {
                    ...b,
                    bullets: arrayMove(b.bullets, oldIndex, newIndex),
                  } satisfies EntryBlock;
                }),
              };
            }),
          }),
        };
      }),

    moveEntryBullet: (sectionId, blockId, bulletId, direction) =>
      set((state) => ({
        resume: touchResume({
          ...state.resume,
          sections: state.resume.sections.map((s) => {
            if (s.id !== sectionId) return s;
            return {
              ...s,
              blocks: s.blocks.map((b) => {
                if (b.id !== blockId || b.type !== "entry") return b;
                const idx = b.bullets.findIndex((bul) => bul.id === bulletId);
                if (idx === -1) return b;
                const targetIdx = direction === "up" ? idx - 1 : idx + 1;
                if (targetIdx < 0 || targetIdx >= b.bullets.length) return b;
                return {
                  ...b,
                  bullets: arrayMove(b.bullets, idx, targetIdx),
                };
              }),
            };
          }),
        }),
      })),
  }));
}

export const useResumeStore = createResumeStore();

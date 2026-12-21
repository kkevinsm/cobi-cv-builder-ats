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
  DEFAULT_STYLE,
  createId,
  createSectionFromTemplate,
  type SectionTemplateId,
} from "@/lib/schema/templates";
import {
  clearAllResumesFromIndexedDb,
  saveResumeToIndexedDb,
} from "@/lib/store/indexeddb";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export type ResumeMeta = {
  id: string;
  name: string;
  updatedAt: string;
};

const MAX_HISTORY = 100;
const TYPING_COALESCE_MS = 600;

/**
 * Pengunjung baru selalu mulai dari CV kosong. Id dibuat deterministik supaya HTML dari server dan klien
 * sama (id acak menyebabkan hydration mismatch); setelah hidrasi, CV baru memakai id acak biasa.
 */
export function getInitialResume(): Resume {
  let n = 0;
  const stabilize = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(stabilize);
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.entries(v).map(([k, val]) => [k, k === "id" && typeof val === "string" ? `init_${n++}` : stabilize(val)])
      );
    }
    return v;
  };
  return { ...(stabilize(createEmptyResume()) as Resume), updatedAt: "1970-01-01T00:00:00.000Z" };
}

export function createEmptyResume(name?: string): Resume {
  const trimmed = name?.trim();
  return {
    schemaVersion: 1,
    id: createId("res"),
    name: trimmed && trimmed.length > 0 ? trimmed : "CV Baru",
    updatedAt: new Date().toISOString(),
    header: {
      fullName: "",
      headline: "",
      location: "",
      phone: "",
      email: "",
      links: [],
    },
    style: { ...DEFAULT_STYLE },
    sections: [
      createSectionFromTemplate("summary"),
      createSectionFromTemplate("experience"),
      createSectionFromTemplate("education"),
      createSectionFromTemplate("skills"),
    ],
  };
}

function cloneResumeWithNewId(source: Resume, name: string): Resume {
  const cloned =
    typeof structuredClone === "function"
      ? structuredClone(source)
      : (JSON.parse(JSON.stringify(source)) as Resume);
  return {
    ...cloned,
    id: createId("res"),
    name,
    updatedAt: new Date().toISOString(),
  };
}

function toMeta(resume: Resume): ResumeMeta {
  return {
    id: resume.id,
    name: resume.name,
    updatedAt: resume.updatedAt,
  };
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

function detectBlockTextEditKey(sectionId: string, prev: Block, next: Block): string | null {
  if (prev.type !== next.type || prev.id !== next.id) return null;
  const p = prev as Record<string, unknown>;
  const n = next as Record<string, unknown>;
  const keys = new Set([...Object.keys(p), ...Object.keys(n)]);
  let changedKey: string | null = null;
  for (const key of keys) {
    if (p[key] !== n[key]) {
      if (changedKey !== null) return null;
      if (typeof n[key] !== "string" || key === "start" || key === "end") return null;
      changedKey = key;
    }
  }
  return changedKey ? `block:${sectionId}:${prev.id}:${changedKey}` : null;
}

export type ResumeStoreState = {
  resume: Resume;
  resumes: ResumeMeta[];
  resumesById: Record<string, Resume>;
  activeResumeId: string;
  saveStatus: SaveStatus;
  hydrated: boolean;

  canUndo: boolean;
  canRedo: boolean;
  undo: () => boolean;
  redo: () => boolean;

  setSaveStatus: (status: SaveStatus) => void;
  setHydrated: (hydrated: boolean) => void;
  hydrateResumes: (resumes: Resume[], activeId?: string | null) => void;
  setResume: (resume: Resume) => void;
  loadResume: (resume: Resume) => void;
  resetToDefault: () => void;

  createResume: (name?: string) => Resume;
  duplicateResume: (id: string) => Resume | null;
  renameResume: (id: string, name: string) => void;
  deleteResume: (id: string) => boolean;
  deleteAllResumes: () => Promise<Resume>;
  switchResume: (id: string) => boolean;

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
  const firstResume = initialResume ?? getInitialResume();

  let past: Resume[] = [];
  let future: Resume[] = [];
  let lastEditKey: string | null = null;
  let lastEditTime = 0;

  const resetHistory = () => {
    past = [];
    future = [];
    lastEditKey = null;
    lastEditTime = 0;
  };

  const syncResumeMap = (
    state: ResumeStoreState,
    prevId: string,
    nextResume: Resume
  ): { resumes: ResumeMeta[]; resumesById: Record<string, Resume> } => {
    const nextById = { ...state.resumesById };
    if (prevId !== nextResume.id) {
      delete nextById[prevId];
    }
    nextById[nextResume.id] = nextResume;

    const meta = toMeta(nextResume);
    let replaced = false;
    const nextList = state.resumes.map((item) => {
      if (item.id === prevId || item.id === nextResume.id) {
        replaced = true;
        return meta;
      }
      return item;
    });
    if (!replaced) {
      nextList.push(meta);
    }
    return { resumes: nextList, resumesById: nextById };
  };

  return create<ResumeStoreState>((set, get) => {
    const applyResumeEdit = (
      nextResume: Resume,
      editKey: string | null = null,
      extraPatch?: Partial<ResumeStoreState>
    ) => {
      const state = get();
      const prevResume = state.resume;
      const now = Date.now();
      const isCoalesced =
        editKey !== null &&
        editKey === lastEditKey &&
        now - lastEditTime <= TYPING_COALESCE_MS;

      if (!isCoalesced) {
        past = [...past, prevResume];
        if (past.length > MAX_HISTORY) {
          past = past.slice(past.length - MAX_HISTORY);
        }
      }

      future = [];
      lastEditKey = editKey;
      lastEditTime = editKey !== null ? now : 0;

      const { resumes, resumesById } = syncResumeMap(state, prevResume.id, nextResume);
      set({
        resume: nextResume,
        activeResumeId: nextResume.id,
        resumes,
        resumesById,
        canUndo: past.length > 0,
        canRedo: false,
        ...extraPatch,
      });
    };

    return {
      resume: firstResume,
      resumes: [toMeta(firstResume)],
      resumesById: { [firstResume.id]: firstResume },
      activeResumeId: firstResume.id,
      saveStatus: "idle",
      hydrated: false,

      canUndo: false,
      canRedo: false,

      undo: () => {
        if (past.length === 0) return false;
        const state = get();
        const restored = past[past.length - 1];
        past = past.slice(0, -1);
        future = [state.resume, ...future];
        lastEditKey = null;
        lastEditTime = 0;

        const { resumes, resumesById } = syncResumeMap(state, state.resume.id, restored);
        set({
          resume: restored,
          activeResumeId: restored.id,
          resumes,
          resumesById,
          canUndo: past.length > 0,
          canRedo: future.length > 0,
        });
        return true;
      },

      redo: () => {
        if (future.length === 0) return false;
        const state = get();
        const restored = future[0];
        future = future.slice(1);
        past = [...past, state.resume];
        if (past.length > MAX_HISTORY) {
          past = past.slice(past.length - MAX_HISTORY);
        }
        lastEditKey = null;
        lastEditTime = 0;

        const { resumes, resumesById } = syncResumeMap(state, state.resume.id, restored);
        set({
          resume: restored,
          activeResumeId: restored.id,
          resumes,
          resumesById,
          canUndo: past.length > 0,
          canRedo: future.length > 0,
        });
        return true;
      },

      setSaveStatus: (saveStatus) => set({ saveStatus }),
      setHydrated: (hydrated) => set({ hydrated }),

      hydrateResumes: (loadedResumes, activeId) => {
        resetHistory();
        const validList = loadedResumes.length > 0 ? loadedResumes : [createEmptyResume()];
        const byId: Record<string, Resume> = {};
        const metas: ResumeMeta[] = [];
        for (const r of validList) {
          byId[r.id] = r;
          metas.push(toMeta(r));
        }
        const active =
          (activeId && byId[activeId]) ? byId[activeId] : validList[0];

        set({
          resume: active,
          resumes: metas,
          resumesById: byId,
          activeResumeId: active.id,
          hydrated: true,
          canUndo: false,
          canRedo: false,
        });
      },

      setResume: (resume) => {
        resetHistory();
        const next = touchResume(resume);
        const state = get();
        const { resumes, resumesById } = syncResumeMap(state, state.resume.id, next);
        set({
          resume: next,
          activeResumeId: next.id,
          resumes,
          resumesById,
          canUndo: false,
          canRedo: false,
        });
      },

      loadResume: (resume) => {
        const parsed = touchResume(ResumeSchema.parse(resume));
        applyResumeEdit(parsed, null, { saveStatus: "saving" });
      },

      resetToDefault: () => {
        applyResumeEdit(touchResume(createEmptyResume()), null);
      },

      createResume: (name) => {
        const state = get();
        const newResume = createEmptyResume(name);
        const nextById = {
          ...state.resumesById,
          [state.resume.id]: state.resume,
          [newResume.id]: newResume,
        };
        const nextList = [...state.resumes, toMeta(newResume)];
        resetHistory();
        set({
          resume: newResume,
          activeResumeId: newResume.id,
          resumes: nextList,
          resumesById: nextById,
          canUndo: false,
          canRedo: false,
        });
        return newResume;
      },

      duplicateResume: (id) => {
        const state = get();
        const source = id === state.activeResumeId ? state.resume : state.resumesById[id];
        if (!source) return null;
        const copy = cloneResumeWithNewId(source, `${source.name} (Salinan)`);
        const nextById = {
          ...state.resumesById,
          [state.resume.id]: state.resume,
          [copy.id]: copy,
        };
        const idx = state.resumes.findIndex((r) => r.id === id);
        const nextList = [...state.resumes];
        if (idx !== -1) {
          nextList.splice(idx + 1, 0, toMeta(copy));
        } else {
          nextList.push(toMeta(copy));
        }
        resetHistory();
        set({
          resume: copy,
          activeResumeId: copy.id,
          resumes: nextList,
          resumesById: nextById,
          canUndo: false,
          canRedo: false,
        });
        return copy;
      },

      renameResume: (id, name) => {
        const state = get();
        if (id === state.activeResumeId) {
          const next = touchResume({ ...state.resume, name });
          applyResumeEdit(next, "resume:name");
          return;
        }
        const target = state.resumesById[id];
        if (!target) return;
        const updated = touchResume({ ...target, name });
        set({
          resumesById: { ...state.resumesById, [id]: updated },
          resumes: state.resumes.map((r) => (r.id === id ? toMeta(updated) : r)),
        });
      },

      deleteResume: (id) => {
        const state = get();
        if (state.resumes.length <= 1 || !state.resumesById[id]) {
          return false;
        }
        const nextById = { ...state.resumesById };
        delete nextById[id];
        const nextList = state.resumes.filter((r) => r.id !== id);

        if (id === state.activeResumeId) {
          const nextActiveMeta = nextList[0];
          const nextActive = nextById[nextActiveMeta.id];
          resetHistory();
          set({
            resume: nextActive,
            activeResumeId: nextActive.id,
            resumes: nextList,
            resumesById: nextById,
            canUndo: false,
            canRedo: false,
          });
        } else {
          set({
            resumes: nextList,
            resumesById: nextById,
          });
        }
        return true;
      },

      deleteAllResumes: async () => {
        let dbFailed = false;
        if (typeof indexedDB !== "undefined") {
          try {
            await clearAllResumesFromIndexedDb();
          } catch {
            dbFailed = true;
          }
        }

        const fresh = createEmptyResume();
        if (typeof indexedDB !== "undefined" && !dbFailed) {
          try {
            await saveResumeToIndexedDb(fresh, true);
          } catch {
            dbFailed = true;
          }
        }

        resetHistory();
        set({
          resume: fresh,
          activeResumeId: fresh.id,
          resumes: [toMeta(fresh)],
          resumesById: { [fresh.id]: fresh },
          canUndo: false,
          canRedo: false,
          saveStatus: dbFailed ? "error" : "saved",
        });
        return fresh;
      },

      switchResume: (id) => {
        const state = get();
        if (id === state.activeResumeId) return true;
        const target = state.resumesById[id];
        if (!target) return false;
        const nextById = {
          ...state.resumesById,
          [state.resume.id]: state.resume,
        };
        resetHistory();
        set({
          resume: target,
          activeResumeId: target.id,
          resumesById: nextById,
          canUndo: false,
          canRedo: false,
        });
        return true;
      },

      updateName: (name) => {
        const state = get();
        applyResumeEdit(touchResume({ ...state.resume, name }), "resume:name");
      },

      updateHeader: (patch) => {
        const state = get();
        const keys = Object.keys(patch);
        const editKey =
          keys.length === 1 && typeof patch[keys[0] as keyof Header] === "string"
            ? `header:${keys[0]}`
            : null;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            header: { ...state.resume.header, ...patch },
          }),
          editKey
        );
      },

      addHeaderLink: () => {
        const state = get();
        applyResumeEdit(
          touchResume({
            ...state.resume,
            header: {
              ...state.resume.header,
              links: [...state.resume.header.links, { label: "", url: "" }],
            },
          }),
          null
        );
      },

      updateHeaderLink: (index, patch) => {
        const state = get();
        const keys = Object.keys(patch);
        const editKey = keys.length === 1 ? `headerLink:${index}:${keys[0]}` : null;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            header: {
              ...state.resume.header,
              links: state.resume.header.links.map((link, i) =>
                i === index ? { ...link, ...patch } : link
              ),
            },
          }),
          editKey
        );
      },

      removeHeaderLink: (index) => {
        const state = get();
        applyResumeEdit(
          touchResume({
            ...state.resume,
            header: {
              ...state.resume.header,
              links: state.resume.header.links.filter((_, i) => i !== index),
            },
          }),
          null
        );
      },

      updateStyle: (patch) => {
        const state = get();
        applyResumeEdit(
          touchResume({
            ...state.resume,
            style: { ...state.resume.style, ...patch },
          }),
          null
        );
      },

      addSection: (templateId) => {
        const state = get();
        const newSection = createSectionFromTemplate(templateId);
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: [...state.resume.sections, newSection],
          }),
          null
        );
        return newSection;
      },

      removeSection: (sectionId) => {
        const state = get();
        if (!state.resume.sections.some((s) => s.id === sectionId)) return;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: state.resume.sections.filter((s) => s.id !== sectionId),
          }),
          null
        );
      },

      restoreSection: (section, index) => {
        const state = get();
        const next = [...state.resume.sections];
        const clamped = Math.max(0, Math.min(index, next.length));
        next.splice(clamped, 0, section);
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: next,
          }),
          null
        );
      },

      renameSection: (sectionId, title) => {
        const state = get();
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId ? { ...s, title } : s
            ),
          }),
          `sectionTitle:${sectionId}`
        );
      },

      toggleSectionVisibility: (sectionId) => {
        const state = get();
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId ? { ...s, visible: !s.visible } : s
            ),
          }),
          null
        );
      },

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
        applyResumeEdit(
          touchResume({
            ...get().resume,
            sections: next,
          }),
          null
        );
        return copy;
      },

      reorderSections: (activeId, overId) => {
        if (activeId === overId) return;
        const state = get();
        const oldIndex = state.resume.sections.findIndex((s) => s.id === activeId);
        const newIndex = state.resume.sections.findIndex((s) => s.id === overId);
        if (oldIndex === -1 || newIndex === -1) return;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: arrayMove(state.resume.sections, oldIndex, newIndex),
          }),
          null
        );
      },

      moveSection: (sectionId, direction) => {
        const state = get();
        const idx = state.resume.sections.findIndex((s) => s.id === sectionId);
        if (idx === -1) return;
        const targetIdx = direction === "up" ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= state.resume.sections.length) return;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: arrayMove(state.resume.sections, idx, targetIdx),
          }),
          null
        );
      },

      addBlock: (sectionId, type) => {
        const state = get();
        const sectionExists = state.resume.sections.some((s) => s.id === sectionId);
        if (!sectionExists) return null;
        const newBlock = createEmptyBlock(type);
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId ? { ...s, blocks: [...s.blocks, newBlock] } : s
            ),
          }),
          null
        );
        return newBlock;
      },

      addSkillCategory: (sectionId, label) => {
        const state = get();
        const sectionExists = state.resume.sections.some((s) => s.id === sectionId);
        if (!sectionExists) return null;
        const newBlock: Block = {
          id: createId("blk"),
          type: "labeledLine",
          label,
          value: "",
          bulleted: true,
        };
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId ? { ...s, blocks: [...s.blocks, newBlock] } : s
            ),
          }),
          null
        );
        return newBlock;
      },

      updateBlock: (sectionId, blockId, updater) => {
        const state = get();
        let editKey: string | null = null;
        let changed = false;

        const nextSections = state.resume.sections.map((s) => {
          if (s.id !== sectionId) return s;
          return {
            ...s,
            blocks: s.blocks.map((b) => {
              if (b.id !== blockId) return b;
              const updated = updater(b);
              if (updated !== b) {
                changed = true;
                editKey = detectBlockTextEditKey(sectionId, b, updated);
              }
              return updated;
            }),
          };
        });

        if (!changed) return;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: nextSections,
          }),
          editKey
        );
      },

      removeBlock: (sectionId, blockId) => {
        const state = get();
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId
                ? { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) }
                : s
            ),
          }),
          null
        );
      },

      reorderBlocks: (sectionId, activeId, overId) => {
        if (activeId === overId) return;
        const state = get();
        let changed = false;
        const nextSections = state.resume.sections.map((s) => {
          if (s.id !== sectionId) return s;
          const oldIndex = s.blocks.findIndex((b) => b.id === activeId);
          const newIndex = s.blocks.findIndex((b) => b.id === overId);
          if (oldIndex === -1 || newIndex === -1) return s;
          changed = true;
          return { ...s, blocks: arrayMove(s.blocks, oldIndex, newIndex) };
        });
        if (!changed) return;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: nextSections,
          }),
          null
        );
      },

      moveBlock: (sectionId, blockId, direction) => {
        const state = get();
        let changed = false;
        const nextSections = state.resume.sections.map((s) => {
          if (s.id !== sectionId) return s;
          const idx = s.blocks.findIndex((b) => b.id === blockId);
          if (idx === -1) return s;
          const targetIdx = direction === "up" ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= s.blocks.length) return s;
          changed = true;
          return { ...s, blocks: arrayMove(s.blocks, idx, targetIdx) };
        });
        if (!changed) return;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: nextSections,
          }),
          null
        );
      },

      addEntryBullet: (sectionId, blockId, afterBulletId) => {
        const state = get();
        const newBulletId = createId("bul");
        let added = false;

        const nextSections = state.resume.sections.map((s) => {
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
        });

        if (!added) return null;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: nextSections,
          }),
          null
        );
        return newBulletId;
      },

      updateEntryBullet: (sectionId, blockId, bulletId, text) => {
        const state = get();
        applyResumeEdit(
          touchResume({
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
          `bullet:${sectionId}:${blockId}:${bulletId}`
        );
      },

      removeEntryBullet: (sectionId, blockId, bulletId) => {
        const state = get();
        applyResumeEdit(
          touchResume({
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
          null
        );
      },

      reorderEntryBullets: (sectionId, blockId, activeId, overId) => {
        if (activeId === overId) return;
        const state = get();
        let changed = false;
        const nextSections = state.resume.sections.map((s) => {
          if (s.id !== sectionId) return s;
          return {
            ...s,
            blocks: s.blocks.map((b) => {
              if (b.id !== blockId || b.type !== "entry") return b;
              const oldIndex = b.bullets.findIndex((bul) => bul.id === activeId);
              const newIndex = b.bullets.findIndex((bul) => bul.id === overId);
              if (oldIndex === -1 || newIndex === -1) return b;
              changed = true;
              return {
                ...b,
                bullets: arrayMove(b.bullets, oldIndex, newIndex),
              } satisfies EntryBlock;
            }),
          };
        });
        if (!changed) return;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: nextSections,
          }),
          null
        );
      },

      moveEntryBullet: (sectionId, blockId, bulletId, direction) => {
        const state = get();
        let changed = false;
        const nextSections = state.resume.sections.map((s) => {
          if (s.id !== sectionId) return s;
          return {
            ...s,
            blocks: s.blocks.map((b) => {
              if (b.id !== blockId || b.type !== "entry") return b;
              const idx = b.bullets.findIndex((bul) => bul.id === bulletId);
              if (idx === -1) return b;
              const targetIdx = direction === "up" ? idx - 1 : idx + 1;
              if (targetIdx < 0 || targetIdx >= b.bullets.length) return b;
              changed = true;
              return {
                ...b,
                bullets: arrayMove(b.bullets, idx, targetIdx),
              };
            }),
          };
        });
        if (!changed) return;
        applyResumeEdit(
          touchResume({
            ...state.resume,
            sections: nextSections,
          }),
          null
        );
      },
    };
  });
}

export const useResumeStore = createResumeStore();

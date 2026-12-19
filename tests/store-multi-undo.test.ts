import { afterEach, describe, expect, it, vi } from "vitest";
import { createResumeStore } from "@/lib/store/resume-store";

describe("Multi-CV variant management", () => {
  it("creates, renames, duplicates, switches, and deletes CVs", () => {
    const store = createResumeStore();
    const initialId = store.getState().activeResumeId;
    expect(store.getState().resumes).toHaveLength(1);

    // Create new CV
    const created = store.getState().createResume("Industri 2026");
    expect(created.name).toBe("Industri 2026");
    expect(created.header.fullName).toBe("");
    expect(store.getState().activeResumeId).toBe(created.id);
    expect(store.getState().resumes).toHaveLength(2);

    // Edit created CV
    store.getState().updateHeader({ fullName: "Budi Santoso" });
    expect(store.getState().resume.header.fullName).toBe("Budi Santoso");

    // Rename inactive CV
    store.getState().renameResume(initialId, "SWE 2026");
    expect(
      store.getState().resumes.find((r) => r.id === initialId)?.name
    ).toBe("SWE 2026");

    // Duplicate active CV
    const dup = store.getState().duplicateResume(created.id);
    expect(dup).not.toBeNull();
    expect(dup?.name).toBe("Industri 2026 (Salinan)");
    expect(dup?.id).not.toBe(created.id);
    expect(dup?.header.fullName).toBe("Budi Santoso");
    expect(store.getState().resumes).toHaveLength(3);
    expect(store.getState().activeResumeId).toBe(dup?.id);

    // Mutating duplicate does not mutate original
    store.getState().updateHeader({ fullName: "Budi Clone" });
    store.getState().switchResume(created.id);
    expect(store.getState().resume.header.fullName).toBe("Budi Santoso");

    // Delete active CV switches to another remaining CV
    const deleted = store.getState().deleteResume(created.id);
    expect(deleted).toBe(true);
    expect(store.getState().resumes).toHaveLength(2);
    expect(store.getState().activeResumeId).not.toBe(created.id);

    // Delete down to 1 CV
    const remainingToDelete = store.getState().resumes[1].id;
    expect(store.getState().deleteResume(remainingToDelete)).toBe(true);
    expect(store.getState().resumes).toHaveLength(1);

    // Cannot delete the last CV
    const lastId = store.getState().resumes[0].id;
    expect(store.getState().deleteResume(lastId)).toBe(false);
    expect(store.getState().resumes).toHaveLength(1);
    expect(store.getState().activeResumeId).toBe(lastId);
  });

  it("resets undo/redo history when switching CVs", () => {
    const store = createResumeStore();
    const firstId = store.getState().activeResumeId;

    store.getState().updateHeader({ fullName: "Edited Name" });
    expect(store.getState().canUndo).toBe(true);

    store.getState().createResume("CV 2");
    expect(store.getState().canUndo).toBe(false);
    expect(store.getState().canRedo).toBe(false);

    store.getState().updateHeader({ fullName: "CV 2 Name" });
    expect(store.getState().canUndo).toBe(true);

    store.getState().switchResume(firstId);
    expect(store.getState().canUndo).toBe(false);
    expect(store.getState().canRedo).toBe(false);
    expect(store.getState().resume.header.fullName).toBe("Edited Name");
  });

  it("deletes all CVs, creates one fresh empty CV, and resets undo/redo", async () => {
    const store = createResumeStore();
    const firstId = store.getState().activeResumeId;
    const second = store.getState().createResume("CV Kedua");
    store.getState().updateHeader({ fullName: "Nama Sementara" });
    store.getState().updateHeader({ headline: "Engineer" });
    store.getState().undo();
    expect(store.getState().canUndo).toBe(true);
    expect(store.getState().canRedo).toBe(true);

    const fresh = await store.getState().deleteAllResumes();

    expect(fresh.id).not.toBe(firstId);
    expect(fresh.id).not.toBe(second.id);
    expect(fresh.name).toBe("CV Baru");
    expect(fresh.header.fullName).toBe("");
    expect(store.getState().resumes).toHaveLength(1);
    expect(store.getState().activeResumeId).toBe(fresh.id);
    expect(store.getState().resume.id).toBe(fresh.id);
    expect(Object.keys(store.getState().resumesById)).toEqual([fresh.id]);
    expect(store.getState().canUndo).toBe(false);
    expect(store.getState().canRedo).toBe(false);
  });
});

describe("Undo / Redo", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("undoes and redoes discrete actions in order and clears redo on new edit", () => {
    const store = createResumeStore();
    const initialSections = store.getState().resume.sections.map((s) => s.id);
    const initialFont = store.getState().resume.style.font;

    expect(store.getState().canUndo).toBe(false);
    expect(store.getState().canRedo).toBe(false);

    // 1. Style change
    store.getState().updateStyle({ font: "inter" });
    expect(store.getState().resume.style.font).toBe("inter");
    expect(store.getState().canUndo).toBe(true);

    // 2. Reorder sections
    store.getState().reorderSections(initialSections[0], initialSections[1]);
    expect(store.getState().resume.sections[0].id).toBe(initialSections[1]);

    // 3. Add block
    const secId = store.getState().resume.sections[0].id;
    const beforeBlocks = store.getState().resume.sections[0].blocks.length;
    store.getState().addBlock(secId, "paragraph");
    expect(store.getState().resume.sections[0].blocks).toHaveLength(beforeBlocks + 1);

    // saveStatus changes must NOT enter history
    store.getState().setSaveStatus("saving");
    store.getState().setSaveStatus("saved");

    // Undo block add
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().resume.sections[0].blocks).toHaveLength(beforeBlocks);
    expect(store.getState().canRedo).toBe(true);

    // Undo section reorder
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().resume.sections[0].id).toBe(initialSections[0]);

    // Redo section reorder
    expect(store.getState().redo()).toBe(true);
    expect(store.getState().resume.sections[0].id).toBe(initialSections[1]);

    // New edit clears redo stack
    store.getState().updateStyle({ paper: "LETTER" });
    expect(store.getState().canRedo).toBe(false);

    // Undo back to initial font
    store.getState().undo();
    store.getState().undo();
    store.getState().undo();
    expect(store.getState().resume.style.font).toBe(initialFont);
    expect(store.getState().canUndo).toBe(false);
  });

  it("coalesces consecutive typing on the same field within ~600ms", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    const store = createResumeStore();
    const initialName = store.getState().resume.header.fullName;

    // Rapid typing burst on fullName
    store.getState().updateHeader({ fullName: "A" });
    vi.advanceTimersByTime(100);
    store.getState().updateHeader({ fullName: "An" });
    vi.advanceTimersByTime(100);
    store.getState().updateHeader({ fullName: "And" });
    vi.advanceTimersByTime(100);
    store.getState().updateHeader({ fullName: "Andi" });

    expect(store.getState().resume.header.fullName).toBe("Andi");

    // One undo reverts the entire burst
    store.getState().undo();
    expect(store.getState().resume.header.fullName).toBe(initialName);
    expect(store.getState().canUndo).toBe(false);

    // Redo restores "Andi"
    store.getState().redo();
    expect(store.getState().resume.header.fullName).toBe("Andi");

    // Typing after >600ms creates a separate undo step
    vi.advanceTimersByTime(700);
    store.getState().updateHeader({ fullName: "Andi Wijaya" });
    store.getState().undo();
    expect(store.getState().resume.header.fullName).toBe("Andi");

    // Switching to another field creates a separate undo step even within 600ms
    vi.advanceTimersByTime(100);
    store.getState().updateHeader({ email: "andi@example.com" });
    expect(store.getState().resume.header.email).toBe("andi@example.com");
    store.getState().undo();
    expect(store.getState().resume.header.email).not.toBe("andi@example.com");
  });

  it("caps undo history at 100 steps", () => {
    const store = createResumeStore();
    for (let i = 1; i <= 120; i++) {
      store.getState().updateStyle({ bodySize: i % 2 === 0 ? 10 : 11 });
    }

    let undoCount = 0;
    while (store.getState().undo()) {
      undoCount++;
    }
    expect(undoCount).toBe(100);
  });

  it("supports undoing loadResume (import)", () => {
    const store = createResumeStore();
    const originalId = store.getState().resume.id;
    const originalName = store.getState().resume.header.fullName;

    const imported = {
      ...store.getState().resume,
      id: "res_imported_undo",
      name: "Imported",
      header: {
        ...store.getState().resume.header,
        fullName: "Siti Rahma",
      },
    };

    store.getState().loadResume(imported);
    expect(store.getState().resume.id).toBe("res_imported_undo");
    expect(store.getState().resume.header.fullName).toBe("Siti Rahma");
    expect(store.getState().canUndo).toBe(true);

    store.getState().undo();
    expect(store.getState().resume.id).toBe(originalId);
    expect(store.getState().resume.header.fullName).toBe(originalName);
  });
});

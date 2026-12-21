import { describe, expect, it } from "vitest";
import { createResumeStore, getInitialResume } from "@/lib/store/resume-store";
import { parseResume } from "@/lib/schema/resume";
import sampleFixture from "@/fixtures/sample-resume.json";

describe("ResumeStore operations", () => {
  it("adds, renames, hides, duplicates, and removes sections", () => {
    const store = createResumeStore();
    const initialCount = store.getState().resume.sections.length;

    const added = store.getState().addSection("certifications");
    expect(store.getState().resume.sections).toHaveLength(initialCount + 1);
    expect(added.title).toBe("Certifications & Achievements");

    store.getState().renameSection(added.id, "Awards");
    expect(
      store.getState().resume.sections.find((s) => s.id === added.id)?.title
    ).toBe("Awards");

    store.getState().toggleSectionVisibility(added.id);
    expect(
      store.getState().resume.sections.find((s) => s.id === added.id)?.visible
    ).toBe(false);

    const copy = store.getState().duplicateSection(added.id);
    expect(copy).not.toBeNull();
    expect(copy?.title).toBe("Awards (Copy)");
    expect(store.getState().resume.sections).toHaveLength(initialCount + 2);

    store.getState().removeSection(added.id);
    expect(store.getState().resume.sections).toHaveLength(initialCount + 1);
  });

  it("reorders sections, blocks, and bullets", () => {
    const store = createResumeStore(parseResume(sampleFixture));
    const sections = store.getState().resume.sections;
    const firstId = sections[0].id;
    const secondId = sections[1].id;

    store.getState().reorderSections(firstId, secondId);
    expect(store.getState().resume.sections[0].id).toBe(secondId);
    expect(store.getState().resume.sections[1].id).toBe(firstId);

    const expSection = store.getState().resume.sections.find((s) => s.id === "sec_exp");
    expect(expSection).toBeDefined();
    if (!expSection) return;

    const blkA = expSection.blocks[0];
    const blkB = expSection.blocks[1];
    store.getState().reorderBlocks(expSection.id, blkA.id, blkB.id);
    const updatedExp = store.getState().resume.sections.find((s) => s.id === "sec_exp");
    expect(updatedExp?.blocks[0].id).toBe(blkB.id);

    if (blkA.type === "entry") {
      const bul1 = blkA.bullets[0].id;
      const bul2 = blkA.bullets[1].id;
      store.getState().reorderEntryBullets(expSection.id, blkA.id, bul1, bul2);
      const updatedEntry = store
        .getState()
        .resume.sections.find((s) => s.id === "sec_exp")
        ?.blocks.find((b) => b.id === blkA.id);
      if (updatedEntry?.type === "entry") {
        expect(updatedEntry.bullets[0].id).toBe(bul2);
      }
    }
  });

  it("adds custom skill category as bulleted labeledLine", () => {
    const store = createResumeStore(parseResume(sampleFixture));
    const skillsSection = store.getState().resume.sections.find((s) => s.id === "sec_skills");
    expect(skillsSection).toBeDefined();
    if (!skillsSection) return;

    const beforeCount = skillsSection.blocks.length;
    const created = store.getState().addSkillCategory(skillsSection.id, "Cloud & DevOps");
    expect(created?.type).toBe("labeledLine");
    if (created?.type === "labeledLine") {
      expect(created.label).toBe("Cloud & DevOps");
      expect(created.bulleted).toBe(true);
    }

    const afterSection = store.getState().resume.sections.find((s) => s.id === "sec_skills");
    expect(afterSection?.blocks).toHaveLength(beforeCount + 1);
  });

  it("loads an imported resume and marks saveStatus as saving", () => {
    const store = createResumeStore();
    const imported = {
      ...store.getState().resume,
      id: "res_imported_1",
      name: "Imported CV",
      header: {
        ...store.getState().resume.header,
        fullName: "Dewi Lestari",
        email: "dewi@example.id",
      },
    };

    store.getState().loadResume(imported);

    expect(store.getState().resume.id).toBe("res_imported_1");
    expect(store.getState().resume.header.fullName).toBe("Dewi Lestari");
    expect(store.getState().saveStatus).toBe("saving");
  });
});

describe("initial state", () => {
  it("starts empty, with no personal data", () => {
    const r = getInitialResume();
    expect(r.header.fullName).toBe("");
    expect(r.header.email).toBe("");
    expect(JSON.stringify(r)).not.toMatch(/kevin|safrisal|wakelabs/i);
    expect(getInitialResume().id).toBe(r.id); // stabil untuk SSR
  });
});

import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllResumesFromIndexedDb,
  deleteResumeFromIndexedDb,
  loadAllResumesFromIndexedDb,
  saveResumeToIndexedDb,
  setActiveResumeIdInIndexedDb,
} from "@/lib/store/indexeddb";
import { createEmptyResume, createResumeStore, getInitialResume } from "@/lib/store/resume-store";

async function clearDatabase(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase("cobi-cv-db");
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

describe("IndexedDB multi-CV storage and migration", () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  it("migrates legacy single resume stored under 'current' key", async () => {
    const legacyResume = {
      ...getInitialResume(),
      id: "res_legacy_1",
      name: "Legacy CV",
    };

    // Seed v1 database with legacy 'current' key
    await new Promise<void>((resolve, reject) => {
      const openReq = indexedDB.open("cobi-cv-db", 1);
      openReq.onupgradeneeded = () => {
        openReq.result.createObjectStore("resumes");
      };
      openReq.onsuccess = () => {
        const db = openReq.result;
        const tx = db.transaction("resumes", "readwrite");
        tx.objectStore("resumes").put(legacyResume, "current");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      openReq.onerror = () => reject(openReq.error);
    });

    const loaded = await loadAllResumesFromIndexedDb();
    expect(loaded.resumes).toHaveLength(1);
    expect(loaded.resumes[0].id).toBe("res_legacy_1");
    expect(loaded.resumes[0].name).toBe("Legacy CV");
    expect(loaded.activeId).toBe("res_legacy_1");

    // Subsequent load still returns the migrated resume cleanly
    const loadedAgain = await loadAllResumesFromIndexedDb();
    expect(loadedAgain.resumes).toHaveLength(1);
    expect(loadedAgain.activeId).toBe("res_legacy_1");
  });

  it("saves multiple resumes, switches active ID, and deletes resumes", async () => {
    const cv1 = { ...getInitialResume(), id: "res_1", name: "SWE 2026" };
    const cv2 = { ...createEmptyResume("Industri 2026"), id: "res_2" };

    await saveResumeToIndexedDb(cv1);
    await saveResumeToIndexedDb(cv2);

    let loaded = await loadAllResumesFromIndexedDb();
    expect(loaded.resumes).toHaveLength(2);
    expect(loaded.activeId).toBe("res_2");

    await setActiveResumeIdInIndexedDb("res_1");
    loaded = await loadAllResumesFromIndexedDb();
    expect(loaded.activeId).toBe("res_1");

    await deleteResumeFromIndexedDb("res_2");
    loaded = await loadAllResumesFromIndexedDb();
    expect(loaded.resumes).toHaveLength(1);
    expect(loaded.resumes[0].id).toBe("res_1");
  });

  it("skips corrupt records without crashing", async () => {
    const validCv = { ...getInitialResume(), id: "res_valid", name: "Valid CV" };
    await saveResumeToIndexedDb(validCv);

    // Inject corrupt data directly into 'resumes' store
    await new Promise<void>((resolve, reject) => {
      const openReq = indexedDB.open("cobi-cv-db", 2);
      openReq.onsuccess = () => {
        const db = openReq.result;
        const tx = db.transaction("resumes", "readwrite");
        tx.objectStore("resumes").put({ broken: true }, "res_corrupt");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      openReq.onerror = () => reject(openReq.error);
    });

    const loaded = await loadAllResumesFromIndexedDb();
    expect(loaded.resumes).toHaveLength(1);
    expect(loaded.resumes[0].id).toBe("res_valid");
    expect(loaded.activeId).toBe("res_valid");
  });

  it("clears all resumes and activeId from IndexedDB", async () => {
    const cv1 = { ...getInitialResume(), id: "res_a", name: "CV A" };
    const cv2 = { ...createEmptyResume("CV B"), id: "res_b" };
    await saveResumeToIndexedDb(cv1);
    await saveResumeToIndexedDb(cv2);

    await clearAllResumesFromIndexedDb();

    const loaded = await loadAllResumesFromIndexedDb();
    expect(loaded.resumes).toHaveLength(0);
    expect(loaded.activeId).toBeNull();
  });

  it("deleteAllResumes clears IndexedDB and persists a single fresh empty resume", async () => {
    const cv1 = { ...getInitialResume(), id: "res_old_1", name: "Old 1" };
    const cv2 = { ...createEmptyResume("Old 2"), id: "res_old_2" };
    await saveResumeToIndexedDb(cv1);
    await saveResumeToIndexedDb(cv2);

    const store = createResumeStore(cv1);
    store.getState().hydrateResumes([cv1, cv2], cv2.id);
    store.getState().updateHeader({ fullName: "Should Be Gone" });
    expect(store.getState().canUndo).toBe(true);

    const fresh = await store.getState().deleteAllResumes();

    expect(store.getState().resumes).toHaveLength(1);
    expect(store.getState().activeResumeId).toBe(fresh.id);
    expect(store.getState().resume.header.fullName).toBe("");
    expect(store.getState().canUndo).toBe(false);
    expect(store.getState().canRedo).toBe(false);

    const loaded = await loadAllResumesFromIndexedDb();
    expect(loaded.resumes).toHaveLength(1);
    expect(loaded.resumes[0].id).toBe(fresh.id);
    expect(loaded.activeId).toBe(fresh.id);
  });
});

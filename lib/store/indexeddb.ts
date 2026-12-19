import { ResumeSchema, type Resume } from "@/lib/schema/resume";

const DB_NAME = "cobi-cv-db";
const DB_VERSION = 2;
const STORE_NAME = "resumes";
const META_STORE_NAME = "meta";
const LEGACY_CURRENT_KEY = "current";
const ACTIVE_ID_KEY = "activeId";

export type LoadedResumesResult = {
  resumes: Resume[];
  activeId: string | null;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(META_STORE_NAME)) {
        db.createObjectStore(META_STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function saveResumeToIndexedDb(
  resume: Resume,
  setAsActive = true
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const stores = setAsActive ? [STORE_NAME, META_STORE_NAME] : [STORE_NAME];
    const tx = db.transaction(stores, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(resume, resume.id);

    req.onerror = () => reject(req.error ?? new Error("Failed to write resume to IndexedDB"));

    if (setAsActive) {
      const metaStore = tx.objectStore(META_STORE_NAME);
      const metaReq = metaStore.put(resume.id, ACTIVE_ID_KEY);
      metaReq.onerror = () =>
        reject(metaReq.error ?? new Error("Failed to write active resume ID to IndexedDB"));
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("IndexedDB transaction error"));
    };
  });
}

export async function setActiveResumeIdInIndexedDb(activeId: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE_NAME, "readwrite");
    const metaStore = tx.objectStore(META_STORE_NAME);
    const req = metaStore.put(activeId, ACTIVE_ID_KEY);

    req.onerror = () =>
      reject(req.error ?? new Error("Failed to update active resume ID in IndexedDB"));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("IndexedDB transaction error"));
    };
  });
}

export async function deleteResumeFromIndexedDb(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);

    req.onerror = () =>
      reject(req.error ?? new Error("Failed to delete resume from IndexedDB"));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("IndexedDB transaction error"));
    };
  });
}

export async function clearAllResumesFromIndexedDb(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME, META_STORE_NAME], "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const metaStore = tx.objectStore(META_STORE_NAME);

    const clearReq = store.clear();
    clearReq.onerror = () =>
      reject(clearReq.error ?? new Error("Failed to clear resumes from IndexedDB"));

    const metaReq = metaStore.delete(ACTIVE_ID_KEY);
    metaReq.onerror = () =>
      reject(metaReq.error ?? new Error("Failed to clear active resume ID from IndexedDB"));

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("IndexedDB transaction error"));
    };
  });
}

export async function loadAllResumesFromIndexedDb(): Promise<LoadedResumesResult> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME, META_STORE_NAME], "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const metaStore = tx.objectStore(META_STORE_NAME);

    const entries: Array<{ key: IDBValidKey; value: unknown }> = [];
    let storedActiveId: unknown = null;

    const activeReq = metaStore.get(ACTIVE_ID_KEY);
    activeReq.onsuccess = () => {
      storedActiveId = activeReq.result;
    };

    const cursorReq = store.openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        entries.push({ key: cursor.key, value: cursor.value });
        cursor.continue();
        return;
      }

      const byId = new Map<string, Resume>();
      let legacyMigrated: Resume | null = null;

      for (const entry of entries) {
        if (entry.key === LEGACY_CURRENT_KEY) {
          const parsed = ResumeSchema.safeParse(entry.value);
          if (parsed.success) {
            legacyMigrated = parsed.data;
          }
          // Remove legacy single-resume key after reading
          store.delete(LEGACY_CURRENT_KEY);
          continue;
        }

        const parsed = ResumeSchema.safeParse(entry.value);
        if (parsed.success) {
          byId.set(parsed.data.id, parsed.data);
        }
      }

      if (legacyMigrated) {
        if (!byId.has(legacyMigrated.id)) {
          byId.set(legacyMigrated.id, legacyMigrated);
          store.put(legacyMigrated, legacyMigrated.id);
        }
      }

      // Put legacy migrated resume first in the list if present
      const resumes: Resume[] = [];
      if (legacyMigrated && byId.has(legacyMigrated.id)) {
        resumes.push(byId.get(legacyMigrated.id)!);
      }
      for (const [id, resume] of byId) {
        if (!legacyMigrated || id !== legacyMigrated.id) {
          resumes.push(resume);
        }
      }

      let activeId: string | null = null;
      if (typeof storedActiveId === "string" && byId.has(storedActiveId)) {
        activeId = storedActiveId;
      } else if (legacyMigrated && byId.has(legacyMigrated.id)) {
        activeId = legacyMigrated.id;
        metaStore.put(activeId, ACTIVE_ID_KEY);
      } else if (resumes.length > 0) {
        activeId = resumes[0].id;
        metaStore.put(activeId, ACTIVE_ID_KEY);
      }

      tx.oncomplete = () => {
        db.close();
        resolve({ resumes, activeId });
      };
    };

    cursorReq.onerror = () => {
      db.close();
      reject(cursorReq.error ?? new Error("Failed to read resumes from IndexedDB"));
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("IndexedDB transaction error"));
    };
  });
}

export async function loadResumeFromIndexedDb(): Promise<Resume | null> {
  const { resumes, activeId } = await loadAllResumesFromIndexedDb();
  if (resumes.length === 0) return null;
  if (activeId) {
    const found = resumes.find((r) => r.id === activeId);
    if (found) return found;
  }
  return resumes[0];
}

import { ResumeSchema, type Resume } from "@/lib/schema/resume";

const DB_NAME = "cobi-cv-db";
const DB_VERSION = 1;
const STORE_NAME = "resumes";
const CURRENT_KEY = "current";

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
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function saveResumeToIndexedDb(resume: Resume): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(resume, CURRENT_KEY);

    req.onerror = () => reject(req.error ?? new Error("Failed to write to IndexedDB"));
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

export async function loadResumeFromIndexedDb(): Promise<Resume | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(CURRENT_KEY);

    req.onsuccess = () => {
      const raw: unknown = req.result;
      db.close();
      if (!raw) {
        resolve(null);
        return;
      }
      const parsed = ResumeSchema.safeParse(raw);
      resolve(parsed.success ? parsed.data : null);
    };

    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to read from IndexedDB"));
    };
  });
}

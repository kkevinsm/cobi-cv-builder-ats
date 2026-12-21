import { create } from "zustand";

/**
 * Calibri adalah font Microsoft berlisensi, jadi tidak ikut aplikasi. File diambil dari perangkat
 * pengguna sendiri (Local Font Access API atau pilih file), disimpan di IndexedDB peramban, dan
 * hanya dipakai untuk menyematkan font ke PDF milik pengguna itu.
 */
export type CalibriFiles = {
  version: number;
  regular: ArrayBuffer;
  bold?: ArrayBuffer;
  italic?: ArrayBuffer;
  boldItalic?: ArrayBuffer;
};

const DB = "cobi-fonts";
const STORE = "fonts";
const KEY = "calibri";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readStored(): Promise<CalibriFiles | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve((req.result as CalibriFiles | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function writeStored(files: CalibriFiles | null): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    if (files) tx.objectStore(STORE).put(files, KEY);
    else tx.objectStore(STORE).delete(KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

type Slot = "regular" | "bold" | "italic" | "boldItalic";

/** Mengenali gaya dari nama gaya ("Bold Italic") atau nama berkas (Calibri.ttf, Calibrib.ttf, Calibri Bold.ttf). */
export function detectSlot(name: string): Slot | null {
  const n = name.toLowerCase().replace(/\.(ttf|otf)$/, "").replace(/[\s_-]+/g, "");
  if (!n.startsWith("calibri")) return null;
  const rest = n.slice("calibri".length);
  if (rest.includes("light")) return null;
  if (rest === "" || rest === "regular") return "regular";
  if (rest === "bolditalic" || rest === "z") return "boldItalic";
  if (rest === "bold" || rest === "b") return "bold";
  if (rest === "italic" || rest === "i") return "italic";
  return null;
}

function isSfnt(buf: ArrayBuffer): boolean {
  const tag = new DataView(buf).getUint32(0);
  return tag === 0x00010000 || tag === 0x74727565 /* true */ || tag === 0x4f54544f /* OTTO */;
}

async function save(parts: Partial<Record<Slot, ArrayBuffer>>): Promise<CalibriFiles> {
  if (!parts.regular) throw new Error("Berkas Calibri Regular (Calibri.ttf) tidak ditemukan.");
  for (const buf of Object.values(parts)) {
    if (!buf || !isSfnt(buf)) throw new Error("Berkas bukan font TrueType/OpenType yang valid.");
  }
  const files: CalibriFiles = { version: Date.now(), regular: parts.regular, ...parts };
  await writeStored(files);
  return files;
}

export async function importCalibriFromFiles(list: File[]): Promise<CalibriFiles> {
  const parts: Partial<Record<Slot, ArrayBuffer>> = {};
  for (const f of list) {
    const slot = detectSlot(f.name);
    if (slot) parts[slot] = await f.arrayBuffer();
  }
  return save(parts);
}

type LocalFontData = { family: string; style: string; blob(): Promise<Blob> };

export const canQueryLocalFonts = () =>
  typeof window !== "undefined" && "queryLocalFonts" in window;

export async function importCalibriFromDevice(): Promise<CalibriFiles> {
  const query = (window as unknown as { queryLocalFonts: () => Promise<LocalFontData[]> }).queryLocalFonts;
  const all = await query.call(window);
  const parts: Partial<Record<Slot, ArrayBuffer>> = {};
  for (const f of all) {
    if (f.family !== "Calibri") continue;
    const slot = detectSlot(`Calibri ${f.style}`);
    if (slot) parts[slot] = await (await f.blob()).arrayBuffer();
  }
  if (!parts.regular) throw new Error("Calibri tidak ditemukan di perangkat ini.");
  return save(parts);
}

type CalibriState = {
  status: "unknown" | "missing" | "ready";
  files: CalibriFiles | null;
  error: string | null;
  init: () => Promise<void>;
  fromDevice: () => Promise<void>;
  fromFiles: (files: File[]) => Promise<void>;
  remove: () => Promise<void>;
};

export const useCalibri = create<CalibriState>((set, get) => {
  const apply = (p: Promise<CalibriFiles>) =>
    p.then(
      (files) => set({ status: "ready", files, error: null }),
      (e: unknown) => set({ error: e instanceof Error ? e.message : "Gagal memuat Calibri" })
    );
  return {
    status: "unknown",
    files: null,
    error: null,
    init: async () => {
      if (get().status !== "unknown") return;
      const files = await readStored().catch(() => null);
      set(files ? { status: "ready", files } : { status: "missing" });
    },
    fromDevice: () => apply(importCalibriFromDevice()),
    fromFiles: (list) => apply(importCalibriFromFiles(list)),
    remove: async () => {
      await writeStored(null);
      set({ status: "missing", files: null, error: null });
    },
  };
});

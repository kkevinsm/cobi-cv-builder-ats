export type PdfPageText = {
  pageNumber: number;
  text: string;
  hasText: boolean;
};

export type PdfTextResult = {
  text: string;
  pageCount: number;
  pages: PdfPageText[];
  emptyPages: number[];
  hasAnyText: boolean;
  needsOcr: boolean;
};

type RawTextItem = {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type TextLine = {
  y: number;
  items: RawTextItem[];
};

const LINE_Y_TOLERANCE = 3;

async function loadPdfJs() {
  if (typeof window === "undefined") {
    const legacy = await import("pdfjs-dist/legacy/build/pdf.mjs");
    return legacy;
  }
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjsLib;
}

/**
 * Group pdf.js text items into visual lines ordered top-to-bottom, left-to-right.
 */
export function reconstructPageLines(items: RawTextItem[]): string[] {
  if (items.length === 0) return [];

  // Sort top-to-bottom (higher PDF y first), then left-to-right
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > LINE_Y_TOLERANCE) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const lines: TextLine[] = [];
  for (const item of sorted) {
    const existing = lines.find((line) => Math.abs(line.y - item.y) <= LINE_Y_TOLERANCE);
    if (existing) {
      existing.items.push(item);
    } else {
      lines.push({ y: item.y, items: [item] });
    }
  }

  lines.sort((a, b) => b.y - a.y);

  return lines
    .map((line) => {
      line.items.sort((a, b) => a.x - b.x);
      let joined = "";
      let prev: RawTextItem | null = null;

      for (const item of line.items) {
        const chunk = item.str;
        if (!chunk) continue;

        if (!prev) {
          joined = chunk;
          prev = item;
          continue;
        }

        const gap = item.x - (prev.x + prev.width);
        const spaceThreshold = Math.max(1.5, (prev.height || 10) * 0.15);
        const needsSpace =
          gap > spaceThreshold && !joined.endsWith(" ") && !chunk.startsWith(" ");

        joined += (needsSpace ? " " : "") + chunk;
        prev = item;
      }

      return joined.trim();
    })
    .filter((line) => line.length > 0);
}

/**
 * Extract text from a text-layered PDF using pdfjs-dist.
 * Detects pages without extractable text so callers can fall back to OCR.
 */
export async function extractPdfText(
  data: ArrayBuffer | Uint8Array
): Promise<PdfTextResult> {
  const pdfjsLib = await loadPdfJs();
  // salin: pdf.js memindahkan (detach) buffer yang diberikan, dan pemanggil memakainya lagi untuk OCR
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  const loadingTask = pdfjsLib.getDocument(
    typeof window === "undefined"
      ? { data: bytes, useWorkerFetch: false }
      : { data: bytes }
  );

  try {
    const doc = await loadingTask.promise;
    const pages: PdfPageText[] = [];
    const emptyPages: number[] = [];

    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const rawItems: RawTextItem[] = [];

      for (const raw of content.items) {
        if ("str" in raw && typeof raw.str === "string" && raw.str.trim().length > 0) {
          const transform = Array.isArray(raw.transform) ? raw.transform : [1, 0, 0, 1, 0, 0];
          rawItems.push({
            str: raw.str,
            x: Number(transform[4] ?? 0),
            y: Number(transform[5] ?? 0),
            width: typeof raw.width === "number" ? raw.width : 0,
            height: typeof raw.height === "number" ? raw.height : 10,
          });
        }
      }

      const lines = reconstructPageLines(rawItems);
      const pageText = lines.join("\n");
      const hasText = pageText.trim().length > 0;

      if (!hasText) {
        emptyPages.push(pageNumber);
      }

      pages.push({
        pageNumber,
        text: pageText,
        hasText,
      });
    }

    const nonEmptyTexts = pages.filter((p) => p.hasText).map((p) => p.text);
    const hasAnyText = nonEmptyTexts.length > 0;

    return {
      text: nonEmptyTexts.join("\n\n"),
      pageCount: doc.numPages,
      pages,
      emptyPages,
      hasAnyText,
      needsOcr: emptyPages.length > 0,
    };
  } finally {
    await loadingTask.destroy();
  }
}

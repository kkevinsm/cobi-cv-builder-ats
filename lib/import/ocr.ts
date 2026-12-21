export type OcrProgress = {
  page: number;
  totalPages: number;
  pageProgress: number; // 0..1
  overallProgress: number; // 0..1
  status: string;
};

export type OcrOptions = {
  onProgress?: (progress: OcrProgress) => void;
  signal?: AbortSignal;
  /** Optional page numbers (1-based) to OCR in a PDF. Defaults to all pages. */
  pageNumbers?: number[];
  /** Scale factor when rendering PDF pages to canvas. Defaults to 2. */
  scale?: number;
};

export type OcrPageResult = {
  pageNumber: number;
  text: string;
  confidence: number;
};

export type OcrResult = {
  text: string;
  pages: OcrPageResult[];
};

export type OcrWorkerLike = {
  recognize: (
    image: Blob | HTMLCanvasElement | string
  ) => Promise<{ data: { text: string; confidence: number } }>;
  setParameters?: (params: Record<string, string>) => Promise<unknown>;
  terminate: () => Promise<unknown>;
};

export type ImageDataLike = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

export const TARGET_OCR_DPI = 300;
export const PDF_POINTS_PER_INCH = 72;
export const DEFAULT_OCR_SCALE = TARGET_OCR_DPI / PDF_POINTS_PER_INCH;
export const MAX_OCR_CANVAS_SIDE = 3600;

export function computeOcrRenderScale(
  pageWidth: number,
  pageHeight: number,
  requestedScale?: number
): number {
  const desired = requestedScale ?? DEFAULT_OCR_SCALE;
  const maxSide = Math.max(pageWidth, pageHeight, 1);
  return Math.min(desired, MAX_OCR_CANVAS_SIDE / maxSide);
}

/**
 * Pure pixel preprocessing for OCR: grayscale luminance, percentile contrast
 * normalization, and Otsu binarization.
 */
export function preprocessImageData(imageData: ImageDataLike): ImageDataLike {
  const { data, width, height } = imageData;
  const pixelCount = width * height;
  const out = new Uint8ClampedArray(data.length);
  if (pixelCount === 0) {
    return { data: out, width, height };
  }

  const gray = new Uint8Array(pixelCount);
  const hist = new Uint32Array(256);

  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    const alpha = data[offset + 3];
    const lum =
      alpha < 128
        ? 255
        : Math.round(
            0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2]
          );
    gray[i] = lum;
    hist[lum] += 1;
  }

  // Contrast stretch using 1st and 99th percentiles to ignore outlier specks
  const lowTarget = Math.floor(pixelCount * 0.01);
  const highTarget = Math.ceil(pixelCount * 0.99);
  let cumulative = 0;
  let low = 0;
  let high = 255;
  let foundLow = false;

  for (let v = 0; v < 256; v++) {
    cumulative += hist[v];
    if (!foundLow && cumulative >= lowTarget) {
      low = v;
      foundLow = true;
    }
    if (cumulative >= highTarget) {
      high = v;
      break;
    }
  }

  const stretched = new Uint8Array(pixelCount);
  const stretchedHist = new Uint32Array(256);
  const range = high - low;

  if (range > 0) {
    for (let i = 0; i < pixelCount; i++) {
      const val = Math.max(0, Math.min(255, Math.round(((gray[i] - low) * 255) / range)));
      stretched[i] = val;
      stretchedHist[val] += 1;
    }
  } else {
    for (let i = 0; i < pixelCount; i++) {
      stretched[i] = gray[i];
      stretchedHist[gray[i]] += 1;
    }
  }

  // Otsu's threshold
  let totalSum = 0;
  for (let t = 0; t < 256; t++) {
    totalSum += t * stretchedHist[t];
  }

  let sumB = 0;
  let wB = 0;
  let maxVariance = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += stretchedHist[t];
    if (wB === 0) continue;
    const wF = pixelCount - wB;
    if (wF === 0) break;

    sumB += t * stretchedHist[t];
    const mB = sumB / wB;
    const mF = (totalSum - sumB) / wF;
    const variance = wB * wF * (mB - mF) * (mB - mF);

    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = t;
    }
  }

  for (let i = 0; i < pixelCount; i++) {
    const bin = range === 0 ? (stretched[i] >= 128 ? 255 : 0) : stretched[i] <= threshold ? 0 : 255;
    const offset = i * 4;
    out[offset] = bin;
    out[offset + 1] = bin;
    out[offset + 2] = bin;
    out[offset + 3] = 255;
  }

  return { data: out, width, height };
}

function fixOcrDigits(token: string): string {
  return token.replace(/[Oo]/g, "0").replace(/[lI]/g, "1").replace(/S/g, "5");
}

function isValidYear(token: string): boolean {
  return /^(?:19|20)\d{2}$/.test(token);
}

const OCR_MONTH_YEAR_REGEX =
  /\b((?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december|januari|februari|maret|mei|juni|juli|agu|ags|agustus|okt|oktober|des|desember)\.?\s+)([0-9OolIS]{4})\b/gi;

const OCR_SLASH_DATE_REGEX = /\b([0-9OolIS]{1,2})\/([0-9OolIS]{4})\b/g;

const OCR_YEAR_RANGE_REGEX =
  /\b([0-9OolIS]{4})(\s*(?:-|–|—|to|s\/d|s\.d\.|hingga|sampai)\s*)([0-9OolIS]{4}|present|current|now|ongoing|sekarang|saat\s+ini|kini)\b/gi;

const GARBAGE_BULLET_LINE_REGEX = /^(?:e|«|©|\*|»|¢|=|\+|°|¿|›|>|o)\s+(.+)$/;
const ANY_BULLET_START_REGEX = /^(?:e|«|©|\*|»|¢|=|\+|°|¿|›|>|o|•|-)\s+/;

/**
 * Pure post-processing for OCR output:
 * - remove <=2 symbol-only garbage lines
 * - join hyphenated words broken across line breaks
 * - normalize misread bullet glyphs ("e ", "« ", "© ", "* ", "» ") to "• "
 * - fix common OCR digit misreads (O->0, l/I->1, S->5) ONLY inside date tokens
 */
export function postProcessOcrText(rawText: string): string {
  const rawLines = rawText.replace(/\r\n?/g, "\n").split("\n");

  // 1. Remove garbage lines (<= 2 symbol-only characters)
  const cleanedLines: string[] = [];
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (trimmed.length > 0 && trimmed.length <= 2 && !/[A-Za-z0-9]/.test(trimmed)) {
      continue;
    }
    cleanedLines.push(trimmed);
  }

  // 2. Join hyphenated words broken across line ends
  const joinedLines: string[] = [];
  for (let i = 0; i < cleanedLines.length; i++) {
    let current = cleanedLines[i];
    while (
      current &&
      /[A-Za-z]-$/.test(current) &&
      i + 1 < cleanedLines.length &&
      /^[a-z]/.test(cleanedLines[i + 1])
    ) {
      current = current.slice(0, -1) + cleanedLines[i + 1];
      i += 1;
    }
    joinedLines.push(current);
  }

  // 3. Normalize misread bullet glyphs when neighboring lines match or body starts uppercase/digit
  const bulletNormalized = joinedLines.map((line, idx) => {
    const match = GARBAGE_BULLET_LINE_REGEX.exec(line);
    if (!match) return line;

    const body = match[1].trim();
    const prev = idx > 0 ? joinedLines[idx - 1] : "";
    const next = idx + 1 < joinedLines.length ? joinedLines[idx + 1] : "";
    const neighborIsBullet =
      ANY_BULLET_START_REGEX.test(prev) || ANY_BULLET_START_REGEX.test(next);
    const startsUpperOrDigit = /^[A-Z0-9]/.test(body);

    if (neighborIsBullet || startsUpperOrDigit) {
      return `• ${body}`;
    }
    return line;
  });

  // 4. Fix OCR digit misreads ONLY inside date tokens
  const dateFixed = bulletNormalized.map((line) => {
    let updated = line.replace(OCR_MONTH_YEAR_REGEX, (full, prefix: string, rawYear: string) => {
      const fixed = fixOcrDigits(rawYear);
      return isValidYear(fixed) ? `${prefix}${fixed}` : full;
    });

    updated = updated.replace(OCR_SLASH_DATE_REGEX, (full, rawMonth: string, rawYear: string) => {
      const fixedMonth = fixOcrDigits(rawMonth);
      const fixedYear = fixOcrDigits(rawYear);
      const monthNum = Number.parseInt(fixedMonth, 10);
      if (/^\d{1,2}$/.test(fixedMonth) && monthNum >= 1 && monthNum <= 12 && isValidYear(fixedYear)) {
        return `${fixedMonth}/${fixedYear}`;
      }
      return full;
    });

    updated = updated.replace(
      OCR_YEAR_RANGE_REGEX,
      (full, rawStart: string, sep: string, rawEnd: string) => {
        const fixedStart = fixOcrDigits(rawStart);
        if (!isValidYear(fixedStart)) return full;
        if (/^[0-9OolIS]{4}$/.test(rawEnd)) {
          const fixedEnd = fixOcrDigits(rawEnd);
          return isValidYear(fixedEnd) ? `${fixedStart}${sep}${fixedEnd}` : full;
        }
        return `${fixedStart}${sep}${rawEnd}`;
      }
    );

    return updated;
  });

  return dateFixed.join("\n").trim();
}

/**
 * Join multi-page OCR/PDF text sequentially without breaking entries or hyphenated words
 * across page boundaries.
 */
export function joinOcrPages(pages: Array<{ pageNumber: number; text: string }>): string {
  const ordered = [...pages]
    .sort((a, b) => a.pageNumber - b.pageNumber)
    .map((p) => p.text.trim())
    .filter((t) => t.length > 0);

  if (ordered.length === 0) return "";

  let combined = ordered[0];
  for (let i = 1; i < ordered.length; i++) {
    const next = ordered[i];
    if (/[A-Za-z]-$/.test(combined) && /^[a-z]/.test(next)) {
      combined = `${combined.slice(0, -1)}${next}`;
    } else {
      combined = `${combined}\n${next}`;
    }
  }
  return combined;
}

export type CreateOcrWorkerFn = (
  langs: string,
  onStatus?: (status: string, progress: number) => void
) => Promise<OcrWorkerLike>;

const OCR_LANGUAGES = "eng+ind";

async function defaultCreateOcrWorker(
  langs: string,
  onStatus?: (status: string, progress: number) => void
): Promise<OcrWorkerLike> {
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker(langs, undefined, {
    logger: (msg) => {
      if (onStatus) {
        onStatus(msg.status ?? "Memproses OCR...", msg.progress ?? 0);
      }
    },
  });
  await worker.setParameters({
    tessedit_pageseg_mode: PSM.SINGLE_COLUMN,
    preserve_interword_spaces: "1",
  });
  return worker;
}

function preprocessCanvasInPlace(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const processed = preprocessImageData({
    data: imgData.data,
    width: imgData.width,
    height: imgData.height,
  });
  imgData.data.set(processed.data);
  ctx.putImageData(imgData, 0, 0);
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException("Proses OCR dibatalkan.", "AbortError");
  }
}

/**
 * Run OCR (eng+ind in a Web Worker) on an image Blob/File/Canvas.
 */
export async function ocrImage(
  image: Blob | HTMLCanvasElement | string,
  options: OcrOptions = {},
  createWorkerFn: CreateOcrWorkerFn = defaultCreateOcrWorker
): Promise<OcrResult> {
  throwIfAborted(options.signal);

  const worker = await createWorkerFn(OCR_LANGUAGES, (status, progress) => {
    options.onProgress?.({
      page: 1,
      totalPages: 1,
      pageProgress: progress,
      overallProgress: progress,
      status,
    });
  });

  try {
    throwIfAborted(options.signal);

    let recognitionTarget: Blob | HTMLCanvasElement | string = image;
    let tempCanvas: HTMLCanvasElement | null = null;

    if (typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement) {
      const ctx = image.getContext("2d");
      if (ctx && image.width > 0 && image.height > 0) {
        preprocessCanvasInPlace(image, ctx);
      }
    } else if (
      typeof document !== "undefined" &&
      typeof createImageBitmap !== "undefined" &&
      typeof Blob !== "undefined" &&
      image instanceof Blob
    ) {
      try {
        const bitmap = await createImageBitmap(image);
        const scale = computeOcrRenderScale(bitmap.width, bitmap.height, 1);
        tempCanvas = document.createElement("canvas");
        tempCanvas.width = Math.max(1, Math.round(bitmap.width * scale));
        tempCanvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = tempCanvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0, tempCanvas.width, tempCanvas.height);
          preprocessCanvasInPlace(tempCanvas, ctx);
          recognitionTarget = tempCanvas;
        }
        bitmap.close();
      } catch {
        // Fallback to original Blob if browser cannot decode bitmap
      }
    }

    const result = await worker.recognize(recognitionTarget);
    if (tempCanvas) {
      tempCanvas.width = 0;
      tempCanvas.height = 0;
    }
    throwIfAborted(options.signal);

    const text = postProcessOcrText(result.data.text);
    options.onProgress?.({
      page: 1,
      totalPages: 1,
      pageProgress: 1,
      overallProgress: 1,
      status: "Selesai",
    });

    return {
      text,
      pages: [
        {
          pageNumber: 1,
          text,
          confidence: result.data.confidence,
        },
      ],
    };
  } finally {
    await worker.terminate();
  }
}

/**
 * Render PDF pages onto offscreen canvases and run OCR (eng+ind) per page.
 * Must be called in a browser environment with canvas support.
 */
export async function ocrPdfPages(
  data: ArrayBuffer | Uint8Array,
  options: OcrOptions = {},
  createWorkerFn: CreateOcrWorkerFn = defaultCreateOcrWorker
): Promise<OcrResult> {
  throwIfAborted(options.signal);

  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  // salin: pdf.js memindahkan (detach) buffer yang diberikan, dan pemanggil memakainya lagi untuk OCR
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  const loadingTask = pdfjsLib.getDocument({ data: bytes });

  let currentPageIndex = 0;
  let totalPages = 1;

  const worker = await createWorkerFn(OCR_LANGUAGES, (status, progress) => {
    const overall =
      totalPages > 0 ? Math.min(1, (currentPageIndex + progress) / totalPages) : progress;
    options.onProgress?.({
      page: currentPageIndex + 1,
      totalPages,
      pageProgress: progress,
      overallProgress: overall,
      status,
    });
  });

  try {
    const pdfDoc = await loadingTask.promise;
    throwIfAborted(options.signal);

    const targetPages =
      options.pageNumbers && options.pageNumbers.length > 0
        ? options.pageNumbers.filter((p) => p >= 1 && p <= pdfDoc.numPages)
        : Array.from({ length: pdfDoc.numPages }, (_, idx) => idx + 1);

    totalPages = Math.max(1, targetPages.length);
    const pages: OcrPageResult[] = [];

    for (let i = 0; i < targetPages.length; i++) {
      throwIfAborted(options.signal);
      currentPageIndex = i;
      const pageNumber = targetPages[i];

      options.onProgress?.({
        page: i + 1,
        totalPages,
        pageProgress: 0,
        overallProgress: i / totalPages,
        status: `Merender halaman ${pageNumber}...`,
      });

      const page = await pdfDoc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = computeOcrRenderScale(
        baseViewport.width,
        baseViewport.height,
        options.scale
      );
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Gagal membuat konteks canvas untuk OCR.");
      }

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      throwIfAborted(options.signal);

      preprocessCanvasInPlace(canvas, ctx);

      const recognized = await worker.recognize(canvas);
      // Release canvas backing store immediately after OCR
      canvas.width = 0;
      canvas.height = 0;

      const text = postProcessOcrText(recognized.data.text);
      pages.push({
        pageNumber,
        text,
        confidence: recognized.data.confidence,
      });

      options.onProgress?.({
        page: i + 1,
        totalPages,
        pageProgress: 1,
        overallProgress: (i + 1) / totalPages,
        status: `Halaman ${pageNumber} selesai`,
      });
    }

    return {
      text: joinOcrPages(pages),
      pages,
    };
  } finally {
    await Promise.allSettled([worker.terminate(), loadingTask.destroy()]);
  }
}

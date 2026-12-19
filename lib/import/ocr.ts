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
  terminate: () => Promise<unknown>;
};

export type CreateOcrWorkerFn = (
  langs: string,
  onStatus?: (status: string, progress: number) => void
) => Promise<OcrWorkerLike>;

const OCR_LANGUAGES = "eng+ind";

async function defaultCreateOcrWorker(
  langs: string,
  onStatus?: (status: string, progress: number) => void
): Promise<OcrWorkerLike> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(langs, undefined, {
    logger: (msg) => {
      if (onStatus) {
        onStatus(msg.status ?? "Memproses OCR...", msg.progress ?? 0);
      }
    },
  });
  return worker;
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
    const result = await worker.recognize(image);
    throwIfAborted(options.signal);

    const text = result.data.text.trim();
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

  const bytes = data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data);
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const scale = options.scale ?? 2;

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

      const recognized = await worker.recognize(canvas);
      // Release canvas backing store immediately after OCR
      canvas.width = 0;
      canvas.height = 0;

      const text = recognized.data.text.trim();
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
      text: pages
        .map((p) => p.text)
        .filter((t) => t.length > 0)
        .join("\n\n"),
      pages,
    };
  } finally {
    await Promise.allSettled([worker.terminate(), loadingTask.destroy()]);
  }
}

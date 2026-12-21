/// <reference lib="webworker" />
import type { Resume } from "@/lib/schema/resume";
import { renderResumePdfBuffer } from "./pdf/render-pdf";

export type PdfWorkerRequest = {
  requestId: number;
  resume: Resume;
  fontsBaseUrl: string;
};

export type PdfWorkerResponse =
  | {
      requestId: number;
      ok: true;
      buffer: ArrayBuffer;
    }
  | {
      requestId: number;
      ok: false;
      error: string;
    };

self.onmessage = async (event: MessageEvent<PdfWorkerRequest>) => {
  const { requestId, resume, fontsBaseUrl } = event.data;
  try {
    const bytes = await renderResumePdfBuffer(resume, fontsBaseUrl);
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
    const response: PdfWorkerResponse = { requestId, ok: true, buffer };
    self.postMessage(response, [buffer]);
  } catch (err) {
    const message = err instanceof Error ? err.message : "PDF render failed";
    const response: PdfWorkerResponse = { requestId, ok: false, error: message };
    self.postMessage(response);
  }
};

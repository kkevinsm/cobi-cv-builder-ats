"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { AtsPanel } from "./AtsPanel";
import { CalibriNotice } from "./CalibriNotice";
import { useCalibri } from "@/lib/fonts/calibri";
import type { Resume } from "@/lib/schema/resume";
import type { PdfWorkerRequest, PdfWorkerResponse } from "@/lib/render/pdf.worker";

type ZoomOption = "fit" | 0.75 | 1 | 1.25;

type PreviewPaneProps = {
  resume: Resume;
  onPdfReady: (blob: Blob | null) => void;
  onRenderingChange: (rendering: boolean) => void;
  toolbar?: ReactNode;
};

export function PreviewPane({ resume, onPdfReady, onRenderingChange, toolbar }: PreviewPaneProps) {
  const [zoom, setZoom] = useState<ZoomOption>("fit");
  const [pageCount, setPageCount] = useState<number>(0);
  const [isRendering, setIsRendering] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(600);

  const calibri = useCalibri((s) => s.files);
  const calibriStatus = useCalibri((s) => s.status);
  const initCalibri = useCalibri((s) => s.init);
  useEffect(() => {
    void initCalibri();
  }, [initCalibri]);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef<number>(0);
  const pagesContainerRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onRenderingChange(isRendering);
  }, [isRendering, onRenderingChange]);

  // Measure scroll area width for "fit" zoom
  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;

    const updateWidth = () => {
      setContainerWidth(Math.max(280, el.clientWidth - 48));
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Initialize PDF Web Worker once
  useEffect(() => {
    const worker = new Worker(new URL("../lib/render/pdf.worker.ts", import.meta.url));
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<PdfWorkerResponse>) => {
      const msg = event.data;
      if (msg.requestId !== requestIdRef.current) return;

      if (!msg.ok) {
        setError(msg.error);
        setIsRendering(false);
        return;
      }

      setError(null);
      const copyForPdfJs = msg.buffer.slice(0);
      const blob = new Blob([msg.buffer], { type: "application/pdf" });
      onPdfReady(blob);
      setPdfBuffer(copyForPdfJs);
    };

    worker.onerror = (err) => {
      setError(err.message || "Gagal menjalankan worker PDF");
      setIsRendering(false);
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [onPdfReady]);

  // Debounced render trigger (max 400ms after typing stops)
  useEffect(() => {
    const timer = setTimeout(() => {
      const worker = workerRef.current;
      if (!worker) return;
      setIsRendering(true);
      const nextId = requestIdRef.current + 1;
      requestIdRef.current = nextId;
      const payload: PdfWorkerRequest = {
        requestId: nextId,
        resume,
        fontsBaseUrl: `${window.location.origin}/fonts`,
        calibri: resume.style.font === "calibri" ? calibri : null,
      };
      worker.postMessage(payload);
    }, 350);

    return () => clearTimeout(timer);
  }, [resume, calibri]);

  // Render PDF pages onto canvases with pdfjs-dist
  useEffect(() => {
    if (!pdfBuffer) return;
    let cancelled = false;

    const renderCanvases = async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjsLib.getDocument({ data: pdfBuffer.slice(0) });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }

        setPageCount(pdfDoc.numPages);
        const container = pagesContainerRef.current;
        if (!container) {
          await loadingTask.destroy();
          return;
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const canvases: HTMLElement[] = [];

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) {
            await loadingTask.destroy();
            return;
          }

          const baseViewport = page.getViewport({ scale: 1 });
          const targetScale =
            zoom === "fit"
              ? Math.min(1.5, containerWidth / baseViewport.width)
              : zoom * (96 / 72);

          const viewport = page.getViewport({ scale: targetScale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.className = "block bg-white shadow-md rounded-sm";
          canvas.setAttribute("aria-label", `Halaman ${pageNum} dari ${pdfDoc.numPages}`);

          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvas, canvasContext: ctx, viewport }).promise;
          }

          // Transparent <a> overlays so links stay clickable on the canvas preview.
          const wrapper = document.createElement("div");
          wrapper.style.position = "relative";
          wrapper.appendChild(canvas);
          const annotations = await page.getAnnotations();
          for (const ann of annotations) {
            if (ann.subtype !== "Link" || !ann.url) continue;
            const [ra, rb, rc, rd] = ann.rect as number[];
            const [ta, tb, tc, td, te, tf] = viewport.transform;
            const x1 = ta * ra + tc * rb + te;
            const y1 = tb * ra + td * rb + tf;
            const x2 = ta * rc + tc * rd + te;
            const y2 = tb * rc + td * rd + tf;
            const a = document.createElement("a");
            a.href = ann.url;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.setAttribute("aria-label", ann.url);
            a.style.cssText = `position:absolute;left:${Math.min(x1, x2)}px;top:${Math.min(y1, y2)}px;width:${Math.abs(x2 - x1)}px;height:${Math.abs(y2 - y1)}px;`;
            wrapper.appendChild(a);
          }
          canvases.push(wrapper);
        }

        if (!cancelled && container) {
          container.innerHTML = "";
          for (const c of canvases) {
            container.appendChild(c);
          }
        }
        await loadingTask.destroy();
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Gagal merender pratinjau PDF");
        }
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    };

    renderCanvases();
    return () => {
      cancelled = true;
    };
  }, [pdfBuffer, zoom, containerWidth]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-2">
      <div className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border bg-surface px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">{toolbar}</div>

        <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span className="font-medium text-text tabular-nums">
            {pageCount > 0 ? `${pageCount} halaman` : "Menyiapkan..."}
          </span>
          {pageCount > 2 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-warning">
              <AlertTriangle className="h-3.5 w-3.5" />
              &gt; 2 halaman
            </span>
          ) : null}
          {isRendering ? (
            <span className="inline-flex items-center gap-1 text-primary">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Merender...
            </span>
          ) : null}
        </div>

        <AtsPanel resume={resume} pageCount={pageCount} />

        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-0.5">
          {(
            [
              ["fit", "Pas Lebar"],
              [0.75, "75%"],
              [1, "100%"],
              [1.25, "125%"],
            ] as [ZoomOption, string][]
          ).map(([val, label]) => (
            <button
              key={String(val)}
              type="button"
              aria-pressed={zoom === val}
              aria-label={`Zoom ${label}`}
              onClick={() => setZoom(val)}
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors tabular-nums ${
                zoom === val
                  ? "bg-primary text-primary-fg"
                  : "text-text-muted hover:text-text"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        </div>
      </div>

      <div ref={scrollAreaRef} className="min-h-0 flex-1 overflow-auto p-6">
        {resume.style.font === "calibri" && calibriStatus === "missing" ? <CalibriNotice /> : null}
        {error ? (
          <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-4 text-sm text-danger">
            {error}
          </div>
        ) : null}

        <div
          ref={pagesContainerRef}
          className="mx-auto flex flex-col items-center gap-5"
          aria-label="Pratinjau dokumen CV"
        />
      </div>
    </div>
  );
}

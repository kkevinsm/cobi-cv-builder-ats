"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  FileText,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import type { Block, EntryBlock, Resume } from "@/lib/schema/resume";
import { createId } from "@/lib/schema/templates";
import { useResumeStore } from "@/lib/store/resume-store";
import { extractPdfText } from "@/lib/import/pdf-text";
import { joinOcrPages, ocrImage, ocrPdfPages } from "@/lib/import/ocr";
import { extractDocxText } from "@/lib/import/docx-text";
import {
  parseResumeTextWithWarnings,
  type ImportWarning,
} from "@/lib/import/heuristic-parser";

type ImportDialogProps = {
  open: boolean;
  onClose: () => void;
};

type DialogStage = "upload" | "processing" | "review";

const ACCEPTED_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg", "docx"]);

function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

function getBaseFileName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").trim();
}

function hasActiveResumeContent(resume: Resume): boolean {
  if (resume.header.fullName.trim().length > 0) return true;
  if (resume.header.email?.trim() || resume.header.phone?.trim()) return true;
  return resume.sections.some((sec) => sec.blocks.length > 0);
}

function summarizeBlock(block: Block): string {
  switch (block.type) {
    case "entry": {
      const org = block.organization ? ` — ${block.organization}` : "";
      const dateRange = [block.start, block.current ? "Sekarang" : block.end]
        .filter(Boolean)
        .join(" - ");
      const datePart = dateRange ? ` (${dateRange})` : "";
      return `${block.title || "(Tanpa judul)"}${org}${datePart} · ${block.bullets.length} bullet`;
    }
    case "labeledLine":
      return `${block.label}: ${block.value}`;
    case "subheading":
      return block.text;
    case "bullet":
      return `• ${block.text}`;
    case "paragraph":
      return block.text.length > 110 ? `${block.text.slice(0, 110)}…` : block.text;
  }
}

export function ImportDialog({ open, onClose }: ImportDialogProps) {
  const titleId = useId();
  const currentResume = useResumeStore((s) => s.resume);
  const loadResume = useResumeStore((s) => s.loadResume);

  const [stage, setStage] = useState<DialogStage>("upload");
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [usedOcr, setUsedOcr] = useState(false);
  const [rawText, setRawText] = useState("");
  const [parsedResume, setParsedResume] = useState<Resume | null>(null);
  const [warnings, setWarnings] = useState<ImportWarning[]>([]);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const resetDialogState = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStage("upload");
    setIsDragging(false);
    setFileName("");
    setProgressPct(0);
    setProgressLabel("");
    setErrorMsg(null);
    setUsedOcr(false);
    setRawText("");
    setParsedResume(null);
    setWarnings([]);
    setConfirmOverwrite(false);
  }, []);

  const handleClose = useCallback(() => {
    resetDialogState();
    onClose();
  }, [onClose, resetDialogState]);

  // Manage focus trap, Escape key, and focus restoration while open
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = requestAnimationFrame(() => {
      const container = dialogRef.current;
      if (!container) return;
      const firstFocusable = container.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      (firstFocusable ?? container).focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
        return;
      }

      if (event.key !== "Tab") return;
      const container = dialogRef.current;
      if (!container) return;

      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !container.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !container.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      abortControllerRef.current?.abort();
      previousFocusRef.current?.focus();
    };
  }, [open, handleClose]);

  const processFile = useCallback(async (file: File) => {
    const ext = getFileExtension(file.name);
    if (!ACCEPTED_EXTENSIONS.has(ext)) {
      setErrorMsg("Format file tidak didukung. Gunakan PDF, PNG, JPG, atau DOCX.");
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setErrorMsg(null);
    setFileName(file.name);
    setStage("processing");
    setProgressPct(5);
    setProgressLabel("Membaca file...");
    setUsedOcr(false);

    try {
      let extractedText = "";
      let ocrUsed = false;

      if (ext === "docx") {
        setProgressLabel("Mengekstrak teks DOCX...");
        setProgressPct(45);
        const buffer = await file.arrayBuffer();
        const res = await extractDocxText(buffer);
        extractedText = res.text;
        setProgressPct(100);
      } else if (ext === "png" || ext === "jpg" || ext === "jpeg") {
        ocrUsed = true;
        setProgressLabel("Menyiapkan OCR (eng+ind)...");
        const ocrRes = await ocrImage(file, {
          signal: controller.signal,
          onProgress: (p) => {
            setProgressPct(Math.max(5, Math.round(p.overallProgress * 100)));
            setProgressLabel(`OCR gambar: ${p.status}`);
          },
        });
        extractedText = ocrRes.text;
      } else if (ext === "pdf") {
        setProgressLabel("Mengekstrak teks PDF...");
        setProgressPct(15);
        const buffer = await file.arrayBuffer();
        const pdfRes = await extractPdfText(buffer);

        if (!pdfRes.needsOcr) {
          extractedText = pdfRes.text;
          setProgressPct(100);
        } else {
          ocrUsed = true;
          const targetPages = pdfRes.hasAnyText ? pdfRes.emptyPages : undefined;
          setProgressLabel(
            pdfRes.hasAnyText
              ? `Menjalankan OCR untuk ${pdfRes.emptyPages.length} halaman tanpa teks...`
              : "PDF hasil scan terdeteksi. Menjalankan OCR..."
          );

          const ocrRes = await ocrPdfPages(buffer, {
            signal: controller.signal,
            pageNumbers: targetPages,
            onProgress: (p) => {
              setProgressPct(Math.max(10, Math.round(p.overallProgress * 100)));
              setProgressLabel(
                `OCR halaman ${p.page} dari ${p.totalPages}: ${p.status}`
              );
            },
          });

          if (pdfRes.hasAnyText) {
            const ocrByPage = new Map(ocrRes.pages.map((p) => [p.pageNumber, p.text]));
            extractedText = joinOcrPages(
              pdfRes.pages.map((p) => ({
                pageNumber: p.pageNumber,
                text: p.hasText ? p.text : ocrByPage.get(p.pageNumber) ?? "",
              }))
            );
          } else {
            extractedText = ocrRes.text;
          }
        }
      }

      if (controller.signal.aborted) return;

      if (!extractedText.trim()) {
        setStage("upload");
        setErrorMsg("Tidak ada teks yang berhasil diekstrak dari file tersebut.");
        return;
      }

      const { resume: structured, warnings: parsedWarnings } =
        parseResumeTextWithWarnings(extractedText, {
          resumeName: getBaseFileName(file.name),
          fromOcr: ocrUsed,
        });
      setUsedOcr(ocrUsed);
      setRawText(extractedText);
      setParsedResume(structured);
      setWarnings(parsedWarnings);
      setStage("review");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStage("upload");
        return;
      }
      setStage("upload");
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memproses file. Coba file lain."
      );
    }
  }, []);

  const handleFileSelection = (files: FileList | null) => {
    const file = files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleReparse = () => {
    if (!rawText.trim()) return;
    const { resume: updated, warnings: updatedWarnings } =
      parseResumeTextWithWarnings(rawText, {
        resumeName: getBaseFileName(fileName),
        fromOcr: usedOcr,
      });
    setParsedResume(updated);
    setWarnings(updatedWarnings);
  };

  const handleMergeSectionUp = (sectionIndex: number) => {
    if (!parsedResume || sectionIndex <= 0) return;
    const target = parsedResume.sections[sectionIndex - 1];
    const source = parsedResume.sections[sectionIndex];
    if (!target || !source) return;

    let addedBlocks: Block[];
    let createdUndatedEntry: EntryBlock | null = null;

    if (source.blocks[0]?.type === "entry") {
      addedBlocks = source.blocks;
    } else {
      const bullets: Array<{ id: string; text: string }> = [];
      let subtitle: string | undefined;
      const trailingBlocks: Block[] = [];

      source.blocks.forEach((blk, idx) => {
        if (
          idx === 0 &&
          blk.type === "paragraph" &&
          blk.text.length <= 70 &&
          !blk.text.endsWith(".")
        ) {
          subtitle = blk.text;
        } else if (blk.type === "paragraph" || blk.type === "bullet") {
          bullets.push({ id: createId("bul"), text: blk.text });
        } else {
          trailingBlocks.push(blk);
        }
      });

      createdUndatedEntry = {
        id: createId("blk"),
        type: "entry",
        title: source.title,
        ...(subtitle ? { subtitle } : {}),
        start: "",
        end: "",
        current: false,
        bullets,
      };
      addedBlocks = [createdUndatedEntry, ...trailingBlocks];
    }

    const updatedSections = parsedResume.sections
      .map((sec, idx) =>
        idx === sectionIndex - 1
          ? { ...sec, blocks: [...sec.blocks, ...addedBlocks] }
          : sec
      )
      .filter((_, idx) => idx !== sectionIndex);

    setParsedResume({
      ...parsedResume,
      sections: updatedSections,
    });

    setWarnings((prev) => {
      const filtered = prev
        .filter(
          (w) =>
            !(w.sectionId === source.id && w.kind === "unknown_section") &&
            !(createdUndatedEntry && w.sectionId === source.id)
        )
        .map((w) => (w.sectionId === source.id ? { ...w, sectionId: target.id } : w));

      if (createdUndatedEntry) {
        filtered.push({
          id: createId("warn"),
          kind: "undated_entry",
          message: "Entri tanpa tanggal",
          sectionId: target.id,
          blockId: createdUndatedEntry.id,
        });
        if (createdUndatedEntry.bullets.length === 0) {
          filtered.push({
            id: createId("warn"),
            kind: "empty_bullets",
            message: "Entri tanpa bullet/deskripsi",
            sectionId: target.id,
            blockId: createdUndatedEntry.id,
          });
        }
      }
      return filtered;
    });
  };

  const handleApplyResume = () => {
    if (!parsedResume) return;
    if (!confirmOverwrite && hasActiveResumeContent(currentResume)) {
      setConfirmOverwrite(true);
      return;
    }
    loadResume(parsedResume);
    handleClose();
  };

  if (!open) return null;

  return (
    <div
      className="cobi-fade fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-surface text-text shadow-xl focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <FileText className="h-4 w-4" />
            </span>
            <div>
              <h2 id={titleId} className="text-base font-semibold text-text">
                Impor CV Lama
              </h2>
              <p className="text-xs text-text-muted">
                Ekstrak PDF, gambar (PNG/JPG), atau DOCX langsung di browser tanpa server.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup dialog impor"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {errorMsg ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {stage === "upload" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileSelection(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
                isDragging
                  ? "border-primary bg-primary-soft/60"
                  : "border-border bg-surface-2 hover:border-primary/60"
              }`}
            >
              <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface text-primary shadow-xs">
                <Upload className="h-5 w-5" />
              </span>
              <p className="text-sm font-medium text-text">
                Seret &amp; lepas file CV di sini, atau pilih file dari perangkat
              </p>
              <p className="mt-1 text-xs text-text-muted">
                Mendukung PDF (teks atau hasil scan), PNG, JPG, dan DOCX
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.docx,application/pdf,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => handleFileSelection(e.target.files)}
                className="sr-only"
                aria-label="Pilih file CV"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Upload className="h-4 w-4" />
                <span>Pilih File</span>
              </button>
            </div>
          ) : null}

          {stage === "processing" ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-surface-2 px-6 py-14 text-center">
              <Loader2 className="mb-3 h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium text-text">{fileName}</p>
              <p className="mt-1 text-xs text-text-muted" aria-live="polite">
                {progressLabel}
              </p>

              <div className="mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-border">
                <div
                  className="h-full bg-primary transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-text-muted tabular-nums">
                {progressPct}%
              </p>

              <button
                type="button"
                onClick={() => {
                  abortControllerRef.current?.abort();
                  setStage("upload");
                }}
                className="mt-5 inline-flex h-8 items-center rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Batalkan
              </button>
            </div>
          ) : null}

          {stage === "review" && parsedResume ? (
            <div className="space-y-4">
              <div
                role="note"
                className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-warning"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <span className="font-semibold">
                    {usedOcr
                      ? "Hasil OCR perlu ditinjau: "
                      : "Tinjau hasil ekstraksi: "}
                  </span>
                  OCR dapat salah membaca angka, tanggal, atau tanda baca. Periksa teks
                  mentah di kiri dan susunan section di kanan sebelum membuat CV.
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Left column: editable raw text */}
                <div className="flex flex-col rounded-lg border border-border bg-surface-2 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label
                      htmlFor="import-raw-text"
                      className="text-xs font-semibold text-text"
                    >
                      Teks Mentah (dapat diedit)
                    </label>
                    <button
                      type="button"
                      onClick={handleReparse}
                      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Susun ulang</span>
                    </button>
                  </div>
                  <textarea
                    id="import-raw-text"
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    rows={16}
                    className="w-full flex-1 resize-y rounded-md border border-border bg-surface p-2.5 font-mono text-xs leading-relaxed text-text focus:border-primary focus:outline-none"
                  />
                </div>

                {/* Right column: structured sections preview */}
                <div className="flex flex-col rounded-lg border border-border bg-surface-2 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text">
                      Hasil Susunan ({parsedResume.sections.length} section)
                    </span>
                    <div className="flex items-center gap-2">
                      {warnings.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning tabular-nums">
                          <AlertTriangle className="h-3 w-3" />
                          <span>{warnings.length} perlu dicek</span>
                        </span>
                      ) : null}
                      <span className="text-xs text-text-muted">
                        {parsedResume.style.locale.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div className="max-h-[360px] flex-1 space-y-2.5 overflow-y-auto pr-1">
                    {/* Header summary */}
                    <div className="rounded-md border border-border bg-surface p-2.5">
                      <p className="text-xs font-semibold text-text">
                        {parsedResume.header.fullName || "(Nama belum terdeteksi)"}
                      </p>
                      {parsedResume.header.headline ? (
                        <p className="text-xs text-text-muted">
                          {parsedResume.header.headline}
                        </p>
                      ) : null}
                      <p className="mt-1 text-xs text-text-muted">
                        {[
                          parsedResume.header.email,
                          parsedResume.header.phone,
                          parsedResume.header.location,
                          ...parsedResume.header.links.map((l) => l.url),
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Belum ada info kontak"}
                      </p>
                    </div>

                    {/* Sections summary */}
                    {parsedResume.sections.length === 0 ? (
                      <p className="rounded-md border border-border bg-surface p-3 text-xs text-text-muted">
                        Belum ada section yang terdeteksi. Edit teks di kiri lalu klik
                        &quot;Susun ulang&quot;.
                      </p>
                    ) : (
                      parsedResume.sections.map((section, secIndex) => {
                        const sectionLevelWarnings = warnings.filter(
                          (w) => w.sectionId === section.id && !w.blockId
                        );
                        const blockWarningsMap = new Map<string, ImportWarning[]>();
                        let blockWarningCount = 0;
                        for (const w of warnings) {
                          if (w.sectionId === section.id && w.blockId) {
                            const list = blockWarningsMap.get(w.blockId) ?? [];
                            list.push(w);
                            blockWarningsMap.set(w.blockId, list);
                            blockWarningCount += 1;
                          }
                        }
                        const totalSecWarnings =
                          sectionLevelWarnings.length + blockWarningCount;
                        const canMergeUp =
                          secIndex > 0 &&
                          sectionLevelWarnings.some((w) => w.canMergeUp);

                        return (
                          <div
                            key={section.id}
                            className="rounded-md border border-border bg-surface p-2.5"
                          >
                            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-text">
                                {section.title}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {totalSecWarnings > 0 ? (
                                  <span className="inline-flex items-center gap-1 rounded border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[11px] font-medium text-warning">
                                    <AlertTriangle className="h-3 w-3" />
                                    <span>Perlu dicek</span>
                                  </span>
                                ) : null}
                                <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[11px] font-medium text-primary tabular-nums">
                                  {section.blocks.length} blok
                                </span>
                              </div>
                            </div>

                            {sectionLevelWarnings.length > 0 ? (
                              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 rounded bg-warning/10 px-2 py-1 text-[11px] text-warning">
                                <span>
                                  {sectionLevelWarnings.map((w) => w.message).join(" · ")}
                                </span>
                                {canMergeUp ? (
                                  <button
                                    type="button"
                                    onClick={() => handleMergeSectionUp(secIndex)}
                                    className="rounded border border-warning/40 bg-surface px-1.5 py-0.5 text-[11px] font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                                  >
                                    Gabungkan dengan section di atasnya
                                  </button>
                                ) : null}
                              </div>
                            ) : null}

                            <ul className="space-y-1 text-xs text-text-muted">
                              {section.blocks.slice(0, 6).map((block) => {
                                const blkWarnings = blockWarningsMap.get(block.id) ?? [];
                                return (
                                  <li key={block.id} className="space-y-0.5">
                                    <div className="truncate">{summarizeBlock(block)}</div>
                                    {blkWarnings.length > 0 ? (
                                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-warning">
                                        <span className="inline-flex items-center gap-0.5 rounded border border-warning/30 bg-warning/10 px-1 py-0.2 font-medium">
                                          Perlu dicek:
                                        </span>
                                        <span>
                                          {blkWarnings.map((w) => w.message).join(" · ")}
                                        </span>
                                      </div>
                                    ) : null}
                                  </li>
                                );
                              })}
                              {section.blocks.length > 6 ? (
                                <li className="text-[11px] italic">
                                  +{section.blocks.length - 6} blok lainnya
                                </li>
                              ) : null}
                            </ul>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {confirmOverwrite ? (
                <div
                  role="alertdialog"
                  aria-label="Konfirmasi ganti CV aktif"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-text"
                >
                  <span>
                    CV yang sedang dibuka sudah berisi data. Yakin ingin menggantinya
                    dengan hasil impor ini?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmOverwrite(false)}
                      className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 font-medium text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyResume}
                      className="inline-flex h-8 items-center rounded-md bg-primary px-3 font-medium text-primary-fg hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      Ya, ganti CV aktif
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3.5">
          <div>
            {stage === "review" ? (
              <button
                type="button"
                onClick={resetDialogState}
                className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Unggah file lain
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Batal
            </button>
            {stage === "review" && !confirmOverwrite ? (
              <button
                type="button"
                onClick={handleApplyResume}
                disabled={!parsedResume}
                className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Buat CV dari hasil ini
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { Download, Redo2, Undo2, Upload } from "lucide-react";
import { mdiFileAccountOutline } from "@mdi/js";
import { useResumeStore } from "@/lib/store/resume-store";
import { ResumeSwitcher } from "./ResumeSwitcher";
import { ThemeToggle } from "./ThemeToggle";

type NavbarProps = {
  onDownloadPdf: () => void;
  onDownloadDocx: () => void;
  onImport: () => void;
  canDownload: boolean;
  isRendering: boolean;
};

export function Navbar({ onDownloadPdf, onDownloadDocx, onImport, canDownload, isRendering }: NavbarProps) {
  const saveStatus = useResumeStore((s) => s.saveStatus);
  const canUndo = useResumeStore((s) => s.canUndo);
  const canRedo = useResumeStore((s) => s.canRedo);
  const undo = useResumeStore((s) => s.undo);
  const redo = useResumeStore((s) => s.redo);

  const saveLabel =
    saveStatus === "saving"
      ? "Menyimpan..."
      : saveStatus === "saved"
        ? "Tersimpan"
        : saveStatus === "error"
          ? "Gagal menyimpan"
          : "";

  return (
    <header className="navbar flex shrink-0 items-center justify-between px-4">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2 font-semibold text-text">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-fg">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
              <path d={mdiFileAccountOutline} />
            </svg>
          </span>
          <span className="hidden sm:inline">Cobi</span>
        </div>

        <ResumeSwitcher />

        <div className="flex items-center gap-1" role="group" aria-label="Riwayat edit">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            aria-label="Urungkan"
            title="Urungkan (Ctrl/Cmd+Z)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            aria-label="Ulangi"
            title="Ulangi (Ctrl/Cmd+Shift+Z)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {saveLabel ? (
          <span
            className={`hidden md:inline-block text-xs ${
              saveStatus === "error" ? "text-danger" : "text-text-muted"
            }`}
            aria-live="polite"
          >
            {saveLabel}
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          aria-label="Impor CV"
          title="Impor CV"
          onClick={onImport}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-sm font-medium sm:px-3 text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Upload className="h-4 w-4" />
          <span className="hidden sm:inline">Impor CV</span>
        </button>

        <button
          type="button"
          aria-label="Unduh PDF"
          title="Unduh PDF"
          onClick={onDownloadPdf}
          disabled={!canDownload}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-sm font-medium sm:px-3 text-primary-fg transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">{isRendering && !canDownload ? "Menyiapkan..." : "Unduh PDF"}</span>
        </button>

        <button
          type="button"
          aria-label="Unduh DOCX"
          title="Unduh DOCX"
          onClick={onDownloadDocx}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-sm font-medium sm:px-3 text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">Unduh DOCX</span>
        </button>

        <ThemeToggle />
      </div>
    </header>
  );
}

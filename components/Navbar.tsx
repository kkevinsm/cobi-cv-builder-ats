"use client";

import { Download, FileText, Upload } from "lucide-react";
import { useResumeStore } from "@/lib/store/resume-store";
import { ThemeToggle } from "./ThemeToggle";

type NavbarProps = {
  onDownloadPdf: () => void;
  onDownloadDocx: () => void;
  onImport: () => void;
  canDownload: boolean;
  isRendering: boolean;
};

export function Navbar({ onDownloadPdf, onDownloadDocx, onImport, canDownload, isRendering }: NavbarProps) {
  const name = useResumeStore((s) => s.resume.name);
  const updateName = useResumeStore((s) => s.updateName);
  const saveStatus = useResumeStore((s) => s.saveStatus);

  const saveLabel =
    saveStatus === "saving"
      ? "Menyimpan..."
      : saveStatus === "saved"
        ? "Tersimpan"
        : saveStatus === "error"
          ? "Gagal menyimpan"
          : "";

  return (
    <header className="navbar flex items-center justify-between px-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex items-center gap-2 font-semibold text-text">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-fg">
            <FileText className="h-4 w-4" />
          </span>
          <span className="hidden sm:inline">Cobi</span>
        </div>

        <input
          type="text"
          value={name}
          onChange={(e) => updateName(e.target.value)}
          aria-label="Nama varian CV"
          className="h-8 w-36 sm:w-48 truncate rounded-md border border-transparent bg-transparent px-2 text-sm font-medium text-text transition-colors hover:border-border hover:bg-surface-2 focus:border-primary focus:bg-surface focus:outline-none"
          placeholder="Nama CV"
        />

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

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onImport}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Upload className="h-4 w-4" />
          <span>Impor CV</span>
        </button>

        <button
          type="button"
          onClick={onDownloadPdf}
          disabled={!canDownload}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          <span>{isRendering && !canDownload ? "Menyiapkan..." : "Unduh PDF"}</span>
        </button>

        <button
          type="button"
          onClick={onDownloadDocx}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Download className="h-4 w-4" />
          <span>Unduh DOCX</span>
        </button>

        <ThemeToggle />
      </div>
    </header>
  );
}

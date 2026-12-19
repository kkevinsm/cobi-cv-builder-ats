"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Copy, Plus, Trash2 } from "lucide-react";
import { useResumeStore } from "@/lib/store/resume-store";

export function ResumeSwitcher() {
  const activeName = useResumeStore((s) => s.resume.name);
  const activeResumeId = useResumeStore((s) => s.activeResumeId);
  const resumes = useResumeStore((s) => s.resumes);
  const createResume = useResumeStore((s) => s.createResume);
  const duplicateResume = useResumeStore((s) => s.duplicateResume);
  const renameResume = useResumeStore((s) => s.renameResume);
  const deleteResume = useResumeStore((s) => s.deleteResume);
  const deleteAllResumes = useResumeStore((s) => s.deleteAllResumes);
  const switchResume = useResumeStore((s) => s.switchResume);

  const [open, setOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<null | "delete-one" | "delete-all">(null);
  const [isDeletingAll, setIsDeletingAll] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const nameInputId = useId();

  const canDelete = resumes.length > 1;
  const displayName = activeName.trim() || "Tanpa Nama";

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setConfirmAction(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (confirmAction !== null) {
          setConfirmAction(null);
        } else {
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, confirmAction]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (!next) setConfirmAction(null);
      return next;
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={popoverId}
        aria-label={`Pilih atau ubah varian CV: ${displayName}`}
        className="inline-flex h-8 max-w-[160px] items-center gap-1.5 rounded-lg border border-transparent bg-transparent px-2.5 text-sm font-medium text-text transition-colors hover:border-border hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:max-w-[220px]"
      >
        <span className="truncate">{displayName}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={popoverId}
          role="dialog"
          aria-label="Kelola varian CV"
          className="absolute left-0 top-full z-50 mt-1.5 w-72 rounded-xl border border-border bg-surface p-2 shadow-lg sm:w-80"
        >
          <div className="mb-2 border-b border-border pb-2">
            <label
              htmlFor={nameInputId}
              className="mb-1 block text-xs font-medium text-text-muted"
            >
              Nama CV aktif
            </label>
            <input
              id={nameInputId}
              type="text"
              value={activeName}
              onChange={(e) => renameResume(activeResumeId, e.target.value)}
              placeholder="Nama CV"
              className="h-8 w-full rounded-lg border border-border bg-surface-2 px-2.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="mb-1 px-1 text-xs font-medium text-text-muted">
            Daftar CV ({resumes.length})
          </div>
          <ul className="max-h-48 space-y-0.5 overflow-y-auto" aria-label="Daftar CV">
            {resumes.map((item) => {
              const isActive = item.id === activeResumeId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      switchResume(item.id);
                      setConfirmAction(null);
                      setOpen(false);
                    }}
                    aria-current={isActive ? "true" : undefined}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                      isActive
                        ? "bg-primary-soft font-medium text-primary"
                        : "text-text hover:bg-surface-2"
                    }`}
                  >
                    <span className="truncate">{item.name.trim() || "Tanpa Nama"}</span>
                    {isActive ? (
                      <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-2 border-t border-border pt-2 space-y-1">
            <button
              type="button"
              onClick={() => {
                createResume();
                setConfirmAction(null);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Plus className="h-4 w-4 text-text-muted" aria-hidden="true" />
              <span>CV baru</span>
            </button>

            <button
              type="button"
              onClick={() => {
                duplicateResume(activeResumeId);
                setConfirmAction(null);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Copy className="h-4 w-4 text-text-muted" aria-hidden="true" />
              <span>Duplikasi</span>
            </button>

            {confirmAction !== "delete-one" ? (
              <button
                type="button"
                disabled={!canDelete || isDeletingAll}
                onClick={() => setConfirmAction("delete-one")}
                title={canDelete ? "Hapus CV aktif" : "Minimal harus ada satu CV"}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-danger transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            ) : (
              <div
                role="alertdialog"
                aria-label="Konfirmasi hapus CV"
                className="rounded-lg border border-border bg-surface-2 p-2"
              >
                <p className="mb-2 text-xs text-text">
                  Hapus <span className="font-semibold">{displayName}</span>?
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteResume(activeResumeId);
                      setConfirmAction(null);
                      setOpen(false);
                    }}
                    className="rounded-md bg-danger px-2.5 py-1 text-xs font-medium text-primary-fg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    Ya, hapus
                  </button>
                </div>
              </div>
            )}

            {confirmAction !== "delete-all" ? (
              <button
                type="button"
                disabled={isDeletingAll}
                onClick={() => setConfirmAction("delete-all")}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-danger transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Hapus semua CV</span>
              </button>
            ) : (
              <div
                role="alertdialog"
                aria-label="Konfirmasi hapus semua CV"
                className="rounded-lg border border-border bg-surface-2 p-2"
              >
                <p className="mb-2 text-xs text-text">
                  Semua CV di perangkat ini akan terhapus dan tidak bisa dikembalikan. Satu CV kosong baru akan dibuat.
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={isDeletingAll}
                    onClick={() => setConfirmAction(null)}
                    className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingAll}
                    onClick={async () => {
                      setIsDeletingAll(true);
                      try {
                        await deleteAllResumes();
                        setConfirmAction(null);
                        setOpen(false);
                      } finally {
                        setIsDeletingAll(false);
                      }
                    }}
                    className="rounded-md bg-danger px-2.5 py-1 text-xs font-medium text-primary-fg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Ya, hapus semua
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

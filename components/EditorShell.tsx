"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { SECTION_TEMPLATES, type SectionTemplateId } from "@/lib/schema/templates";
import type { Section } from "@/lib/schema/resume";
import { useResumeStore } from "@/lib/store/resume-store";
import {
  deleteResumeFromIndexedDb,
  loadAllResumesFromIndexedDb,
  saveResumeToIndexedDb,
} from "@/lib/store/indexeddb";
import { createIndonesianAnnouncements } from "@/lib/dnd/announcements";
import { getDefaultExportFilename } from "@/lib/render/layout";
import { Navbar } from "./Navbar";
import { HeaderForm } from "./HeaderForm";
import { SectionCard } from "./SectionCard";
import { StyleToolbar } from "./StyleToolbar";
import { ImportDialog } from "./ImportDialog";
import { PreviewPane } from "./PreviewPane";

type DeletedToast = {
  section: Section;
  index: number;
};

export function EditorShell() {
  const resume = useResumeStore((s) => s.resume);
  const resumes = useResumeStore((s) => s.resumes);
  const resumesById = useResumeStore((s) => s.resumesById);
  const activeResumeId = useResumeStore((s) => s.activeResumeId);
  const hydrated = useResumeStore((s) => s.hydrated);
  const setHydrated = useResumeStore((s) => s.setHydrated);
  const hydrateResumes = useResumeStore((s) => s.hydrateResumes);
  const setSaveStatus = useResumeStore((s) => s.setSaveStatus);
  const undo = useResumeStore((s) => s.undo);
  const redo = useResumeStore((s) => s.redo);
  const addSection = useResumeStore((s) => s.addSection);
  const restoreSection = useResumeStore((s) => s.restoreSection);
  const reorderSections = useResumeStore((s) => s.reorderSections);

  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [splitPct, setSplitPct] = useState<number>(44);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [isRendering, setIsRendering] = useState(true);
  const [deletedToast, setDeletedToast] = useState<DeletedToast | null>(null);

  const addMenuRef = useRef<HTMLDivElement>(null);
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextSaveRef = useRef(true);
  const prevActiveIdRef = useRef<string>(activeResumeId);
  const prevResumeIdsRef = useRef<string[]>(resumes.map((r) => r.id));

  const sectionSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Restore splitter position
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem("cobi-split-pct");
        if (saved) {
          const parsed = Number.parseFloat(saved);
          if (!Number.isNaN(parsed) && parsed >= 25 && parsed <= 70) {
            setSplitPct(parsed);
          }
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Hydrate from IndexedDB on mount
  useEffect(() => {
    let active = true;
    loadAllResumesFromIndexedDb()
      .then(({ resumes: storedResumes, activeId }) => {
        if (!active) return;
        if (storedResumes.length > 0) {
          skipNextSaveRef.current = true;
          prevResumeIdsRef.current = storedResumes.map((r) => r.id);
          const resolvedActiveId =
            activeId && storedResumes.some((r) => r.id === activeId)
              ? activeId
              : storedResumes[0].id;
          prevActiveIdRef.current = resolvedActiveId;
          hydrateResumes(storedResumes, resolvedActiveId);
        } else {
          setHydrated(true);
        }
      })
      .catch(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, [hydrateResumes, setHydrated]);

  // Sync deletions and active CV switches immediately to IndexedDB
  useEffect(() => {
    if (!hydrated) return;

    const currentIds = resumes.map((r) => r.id);
    const removedIds = prevResumeIdsRef.current.filter((id) => !currentIds.includes(id));
    for (const removedId of removedIds) {
      deleteResumeFromIndexedDb(removedId).catch(() => {});
    }
    prevResumeIdsRef.current = currentIds;

    const prevActiveId = prevActiveIdRef.current;
    if (prevActiveId !== activeResumeId) {
      const prevResume = resumesById[prevActiveId];
      if (prevResume) {
        saveResumeToIndexedDb(prevResume, false).catch(() => {});
      }
      prevActiveIdRef.current = activeResumeId;
      skipNextSaveRef.current = true;
      setSaveStatus("saving");
      saveResumeToIndexedDb(resume, true)
        .then(() => setSaveStatus("saved"))
        .catch(() => setSaveStatus("error"));
    }
  }, [hydrated, resumes, resumesById, activeResumeId, resume, setSaveStatus]);

  // Global keyboard shortcuts for Undo/Redo outside text inputs
  useEffect(() => {
    const isTextEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.isContentEditable) return true;
      if (target instanceof HTMLTextAreaElement) return true;
      if (target instanceof HTMLInputElement) {
        const nonTextTypes = new Set([
          "checkbox",
          "radio",
          "button",
          "submit",
          "reset",
          "file",
          "range",
          "color",
        ]);
        return !nonTextTypes.has(target.type);
      }
      return false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (importOpen || e.defaultPrevented) return;
      if (isTextEditableTarget(e.target)) return;
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey && e.ctrlKey)) {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [importOpen, undo, redo]);

  // Autosave to IndexedDB 1s after changes
  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      setSaveStatus("saved");
      return;
    }

    setSaveStatus("saving");
    const timer = setTimeout(() => {
      saveResumeToIndexedDb(resume)
        .then(() => setSaveStatus("saved"))
        .catch(() => setSaveStatus("error"));
    }, 1000);

    return () => clearTimeout(timer);
  }, [resume, hydrated, setSaveStatus]);

  // Close add-section menu on outside click
  useEffect(() => {
    if (!addMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [addMenuOpen]);

  // Splitter drag handling
  useEffect(() => {
    if (!isDraggingSplit) return;

    const handleMove = (e: MouseEvent) => {
      const container = mainContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const totalWidth = rect.width;
      if (totalWidth <= 0) return;

      const rawLeft = e.clientX - rect.left;
      const minLeft = 380;
      const minRight = 420;
      const clampedLeft = Math.max(minLeft, Math.min(rawLeft, totalWidth - minRight));
      const pct = (clampedLeft / totalWidth) * 100;
      setSplitPct(pct);
    };

    const handleUp = () => {
      setIsDraggingSplit(false);
      try {
        localStorage.setItem("cobi-split-pct", String(Math.round(splitPct * 10) / 10));
      } catch {
        // ignore
      }
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [isDraggingSplit, splitPct]);

  const handleSectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderSections(String(active.id), String(over.id));
    }
  };

  const handleSectionRemoved = (section: Section, index: number) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setDeletedToast({ section, index });
    toastTimerRef.current = setTimeout(() => {
      setDeletedToast(null);
    }, 6000);
  };

  const handleUndoDelete = () => {
    if (!deletedToast) return;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    restoreSection(deletedToast.section, deletedToast.index);
    setDeletedToast(null);
  };

  const handleAddSection = (tplId: SectionTemplateId) => {
    addSection(tplId);
    setAddMenuOpen(false);
  };

  const handleDownloadPdf = useCallback(() => {
    if (!pdfBlob) return;
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = getDefaultExportFilename(resume.header.fullName);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [pdfBlob, resume.header.fullName]);

  const handleDownloadDocx = useCallback(async () => {
    const { buildResumeDocxBlob } = await import("@/lib/render/docx/build-docx");
    const blob = await buildResumeDocxBlob(resume);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = getDefaultExportFilename(resume.header.fullName, undefined, "docx");
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [resume]);

  const handlePdfReady = useCallback((blob: Blob | null) => {
    setPdfBlob(blob);
  }, []);

  const handleRenderingChange = useCallback((rendering: boolean) => {
    setIsRendering(rendering);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text lg:h-screen lg:min-h-0 lg:overflow-hidden">
      <Navbar
        onDownloadPdf={handleDownloadPdf}
        onDownloadDocx={handleDownloadDocx}
        onImport={() => setImportOpen(true)}
        canDownload={Boolean(pdfBlob)}
        isRendering={isRendering}
      />
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />

      {/* Mobile / tablet segmented tab (< 1024px) */}
      <div className="border-b border-border bg-surface px-4 py-2 lg:hidden">
        <div className="grid grid-cols-2 rounded-lg border border-border bg-surface-2 p-0.5">
          <button
            type="button"
            aria-pressed={mobileTab === "edit"}
            onClick={() => setMobileTab("edit")}
            className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
              mobileTab === "edit"
                ? "bg-primary text-primary-fg"
                : "text-text-muted hover:text-text"
            }`}
          >
            Edit
          </button>
          <button
            type="button"
            aria-pressed={mobileTab === "preview"}
            onClick={() => setMobileTab("preview")}
            className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
              mobileTab === "preview"
                ? "bg-primary text-primary-fg"
                : "text-text-muted hover:text-text"
            }`}
          >
            Preview
          </button>
        </div>
      </div>

      {/* Main two-panel area */}
      <div
        ref={mainContainerRef}
        className="flex flex-1 flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden"
      >
        {/* Left panel: Form */}
        <main
          className={`cobi-left-panel flex-1 overflow-y-auto p-4 lg:h-full lg:min-h-0 lg:flex-none ${
            mobileTab === "edit" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="mx-auto max-w-2xl space-y-3 pb-12">
            <HeaderForm />

            <DndContext
              id="cobi-sections-dnd"
              sensors={sectionSensors}
              collisionDetection={closestCenter}
              onDragEnd={handleSectionDragEnd}
              accessibility={{ announcements: createIndonesianAnnouncements("Section") }}
            >
              <SortableContext
                items={resume.sections.map((s) => s.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {resume.sections.map((section, idx) => (
                    <SectionCard
                      key={section.id}
                      section={section}
                      index={idx}
                      total={resume.sections.length}
                      onSectionRemoved={handleSectionRemoved}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>

            <div className="relative" ref={addMenuRef}>
              <button
                type="button"
                onClick={() => setAddMenuOpen((v) => !v)}
                aria-expanded={addMenuOpen}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface py-2.5 text-sm font-medium text-primary transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Plus className="h-4 w-4" />
                Tambah section
              </button>

              {addMenuOpen ? (
                <div className="absolute left-0 right-0 z-30 mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-2 shadow-lg sm:grid-cols-4">
                  {SECTION_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleAddSection(tpl.id)}
                      className="rounded-lg px-3 py-2 text-left text-xs font-medium text-text hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

          </div>
        </main>

        {/* Draggable splitter (desktop only) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Ubah lebar panel editor dan pratinjau"
          tabIndex={0}
          onMouseDown={() => setIsDraggingSplit(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              setSplitPct((p) => Math.max(30, p - 2));
            } else if (e.key === "ArrowRight") {
              setSplitPct((p) => Math.min(65, p + 2));
            }
          }}
          className="hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-border transition-colors hover:bg-primary focus-visible:bg-primary focus-visible:outline-none lg:flex"
        />

        {/* Right panel: Preview */}
        <aside
          className={`min-w-0 flex-1 lg:h-full lg:min-h-0 lg:min-w-[420px] ${
            mobileTab === "preview" ? "block h-[calc(100vh-105px)]" : "hidden lg:block"
          }`}
        >
          <PreviewPane
            resume={resume}
            onPdfReady={handlePdfReady}
            onRenderingChange={handleRenderingChange}
            toolbar={<StyleToolbar />}
          />
        </aside>
      </div>

      {/* Apply desktop split width cleanly to <main> */}
      <style>{`
        @media (min-width: 1024px) {
          .cobi-left-panel {
            width: ${splitPct}%;
            min-width: 380px;
          }
        }
      `}</style>

      {/* Undo delete section toast */}
      {deletedToast ? (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-text shadow-lg"
        >
          <span>Section dihapus</span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Urungkan
          </button>
        </div>
      ) : null}
    </div>
  );
}

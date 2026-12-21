"use client";

import { useEffect, useRef, useState } from "react";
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
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  MoreHorizontal,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import type { Block, Section } from "@/lib/schema/resume";
import { SKILL_CATEGORY_SUGGESTIONS } from "@/lib/schema/templates";
import { useResumeStore } from "@/lib/store/resume-store";
import { createIndonesianAnnouncements } from "@/lib/dnd/announcements";
import { BlockEditor } from "./BlockEditor";

type SectionCardProps = {
  section: Section;
  index: number;
  total: number;
  onSectionRemoved: (section: Section, index: number) => void;
};

export function SectionCard({
  section,
  index,
  total,
  onSectionRemoved,
}: SectionCardProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(section.title);
  const [menuOpen, setMenuOpen] = useState(false);
  const [skillMenuOpen, setSkillMenuOpen] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const renameSection = useResumeStore((s) => s.renameSection);
  const toggleSectionVisibility = useResumeStore((s) => s.toggleSectionVisibility);
  const duplicateSection = useResumeStore((s) => s.duplicateSection);
  const removeSection = useResumeStore((s) => s.removeSection);
  const moveSection = useResumeStore((s) => s.moveSection);
  const addBlock = useResumeStore((s) => s.addBlock);
  const addSkillCategory = useResumeStore((s) => s.addSkillCategory);
  const reorderBlocks = useResumeStore((s) => s.reorderBlocks);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });

  const blockSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (editingTitle) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [editingTitle]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const commitTitle = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== section.title) {
      renameSection(section.id, trimmed);
    } else {
      setDraftTitle(section.title);
    }
    setEditingTitle(false);
  };

  const handleBlockDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderBlocks(section.id, String(active.id), String(over.id));
    }
  };

  const handleRemove = () => {
    setMenuOpen(false);
    removeSection(section.id);
    onSectionRemoved(section, index);
  };

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isSkillsLike =
    section.title.toLowerCase().includes("skill") ||
    section.blocks.some((b) => b.type === "labeledLine");

  return (
    <section
      id={`section-${section.id}`}
      ref={setNodeRef}
      style={style}
      className={`rounded-xl border bg-surface transition-shadow ${
        isDragging
          ? "z-30 border-primary shadow-md ring-2 ring-primary"
          : "border-border"
      } ${!section.visible ? "opacity-70" : ""}`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Seret section ${section.title}`}
            className="inline-flex h-8 w-7 shrink-0 cursor-grab items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Buka section ${section.title}` : `Lipat section ${section.title}`}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-primary"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {editingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitTitle();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setDraftTitle(section.title);
                  setEditingTitle(false);
                }
              }}
              aria-label="Ubah nama section"
              className="min-w-0 flex-1 rounded-md border border-primary bg-surface px-2 py-1 text-sm font-semibold text-text focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftTitle(section.title);
                setEditingTitle(true);
              }}
              title="Klik untuk mengganti nama section"
              className="min-w-0 flex-1 truncate rounded-md px-1.5 py-1 text-left text-sm font-semibold text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
            >
              {section.title}
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => toggleSectionVisibility(section.id)}
            aria-label={section.visible ? `Sembunyikan ${section.title}` : `Tampilkan ${section.title}`}
            aria-pressed={!section.visible}
            title={section.visible ? "Sembunyikan dari CV" : "Tampilkan di CV"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-primary"
          >
            {section.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-warning" />}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={`Menu section ${section.title}`}
              aria-expanded={menuOpen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-primary"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-1 w-44 rounded-lg border border-border bg-surface py-1 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={index === 0}
                  onClick={() => {
                    moveSection(section.id, "up");
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-text hover:bg-surface-2 disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  Naikkan
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={index === total - 1}
                  onClick={() => {
                    moveSection(section.id, "down");
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-text hover:bg-surface-2 disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                  Turunkan
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    duplicateSection(section.id);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-text hover:bg-surface-2"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplikasi
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleRemove}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-danger hover:bg-surface-2"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus section
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {!collapsed ? (
        <div className="cobi-rise space-y-2.5 border-t border-border p-3">
          <DndContext
            id={`cobi-blocks-${section.id}`}
            sensors={blockSensors}
            collisionDetection={closestCenter}
            onDragEnd={handleBlockDragEnd}
            accessibility={{ announcements: createIndonesianAnnouncements("Blok") }}
          >
            <SortableContext
              items={section.blocks.map((b) => b.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2.5">
                {section.blocks.map((block, idx) => (
                  <BlockEditor
                    key={block.id}
                    sectionId={section.id}
                    block={block}
                    index={idx}
                    total={section.blocks.length}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {(
              [
                ["entry", "Entri"],
                ["paragraph", "Paragraf"],
                ["bullet", "Bullet"],
                ["labeledLine", "Label: Isi"],
                ["subheading", "Subjudul"],
              ] as [Block["type"], string][]
            ).map(([type, label]) => (
              <button
                key={type}
                type="button"
                onClick={() => addBlock(section.id, type)}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-xs font-medium text-text hover:border-primary hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Plus className="h-3 w-3" />
                {label}
              </button>
            ))}

            {isSkillsLike ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSkillMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Plus className="h-3 w-3" />
                  Tambah kategori skill
                </button>

                {skillMenuOpen ? (
                  <div className="absolute left-0 z-30 mt-1 w-48 rounded-lg border border-border bg-surface p-1 shadow-lg">
                    {SKILL_CATEGORY_SUGGESTIONS.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          addSkillCategory(section.id, cat);
                          setSkillMenuOpen(false);
                        }}
                        className="block w-full rounded-md px-2.5 py-1.5 text-left text-xs text-text hover:bg-surface-2"
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

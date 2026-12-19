"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
import type { Block } from "@/lib/schema/resume";
import { useResumeStore } from "@/lib/store/resume-store";
import { EntryForm } from "./EntryForm";

const BLOCK_TYPE_LABELS: Record<Block["type"], string> = {
  entry: "Entri",
  paragraph: "Paragraf",
  bullet: "Bullet",
  labeledLine: "Label: Isi",
  subheading: "Subjudul",
};

type BlockEditorProps = {
  sectionId: string;
  block: Block;
  index: number;
  total: number;
};

export function BlockEditor({ sectionId, block, index, total }: BlockEditorProps) {
  const updateBlock = useResumeStore((s) => s.updateBlock);
  const removeBlock = useResumeStore((s) => s.removeBlock);
  const moveBlock = useResumeStore((s) => s.moveBlock);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border border-border bg-surface p-3 ${
        isDragging ? "z-20 shadow-md ring-2 ring-primary" : ""
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Seret blok ${BLOCK_TYPE_LABELS[block.type]}`}
            className="inline-flex h-7 w-6 cursor-grab items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <span className="rounded bg-primary-soft px-1.5 py-0.5 text-xs font-medium text-primary">
            {BLOCK_TYPE_LABELS[block.type]}
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => moveBlock(sectionId, block.id, "up")}
            disabled={index === 0}
            aria-label="Naikkan blok"
            className="inline-flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => moveBlock(sectionId, block.id, "down")}
            disabled={index === total - 1}
            aria-label="Turunkan blok"
            className="inline-flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => removeBlock(sectionId, block.id)}
            aria-label="Hapus blok"
            className="inline-flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {block.type === "paragraph" ? (
        <textarea
          rows={3}
          value={block.text}
          onChange={(e) =>
            updateBlock(sectionId, block.id, (prev) =>
              prev.type === "paragraph" ? { ...prev, text: e.target.value } : prev
            )
          }
          placeholder="Tulis paragraf ringkasan (**tebal**, *miring*)..."
          className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
        />
      ) : null}

      {block.type === "bullet" ? (
        <input
          type="text"
          value={block.text}
          onChange={(e) =>
            updateBlock(sectionId, block.id, (prev) =>
              prev.type === "bullet" ? { ...prev, text: e.target.value } : prev
            )
          }
          placeholder="Isi poin bullet (**tebal**, *miring*)..."
          className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
        />
      ) : null}

      {block.type === "subheading" ? (
        <input
          type="text"
          value={block.text}
          onChange={(e) =>
            updateBlock(sectionId, block.id, (prev) =>
              prev.type === "subheading" ? { ...prev, text: e.target.value } : prev
            )
          }
          placeholder="Subjudul, mis. Hard Skills/Technical:"
          className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm font-medium text-text focus:border-primary focus:bg-surface focus:outline-none"
        />
      ) : null}

      {block.type === "labeledLine" ? (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[160px_1fr]">
            <input
              type="text"
              value={block.label}
              onChange={(e) =>
                updateBlock(sectionId, block.id, (prev) =>
                  prev.type === "labeledLine" ? { ...prev, label: e.target.value } : prev
                )
              }
              placeholder="Label (mis. Languages)"
              aria-label="Label"
              className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm font-medium text-text focus:border-primary focus:bg-surface focus:outline-none"
            />
            <input
              type="text"
              value={block.value}
              onChange={(e) =>
                updateBlock(sectionId, block.id, (prev) =>
                  prev.type === "labeledLine" ? { ...prev, value: e.target.value } : prev
                )
              }
              placeholder="Isi (mis. TypeScript, Go, SQL)"
              aria-label="Isi"
              className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-muted">
            <input
              type="checkbox"
              checked={block.bulleted}
              onChange={(e) =>
                updateBlock(sectionId, block.id, (prev) =>
                  prev.type === "labeledLine" ? { ...prev, bulleted: e.target.checked } : prev
                )
              }
              className="h-3.5 w-3.5 rounded border-border accent-primary"
            />
            Pakai bullet
          </label>
        </div>
      ) : null}

      {block.type === "entry" ? <EntryForm sectionId={sectionId} block={block} /> : null}
    </div>
  );
}

"use client";

import { useRef } from "react";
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
import { GripVertical, Plus, Trash2 } from "lucide-react";
import type { EntryBullet } from "@/lib/schema/resume";
import { useResumeStore } from "@/lib/store/resume-store";
import { createIndonesianAnnouncements } from "@/lib/dnd/announcements";

type SortableBulletRowProps = {
  bullet: EntryBullet;
  index: number;
  onUpdate: (text: string) => void;
  onEnter: () => void;
  onBackspaceEmpty: () => void;
  onRemove: () => void;
  registerInput: (id: string, el: HTMLInputElement | null) => void;
};

function SortableBulletRow({
  bullet,
  index,
  onUpdate,
  onEnter,
  onBackspaceEmpty,
  onRemove,
  registerInput,
}: SortableBulletRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: bullet.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-1.5 rounded-lg ${
        isDragging ? "z-10 bg-surface shadow-md ring-1 ring-primary" : ""
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Seret bullet ${index + 1}`}
        className="inline-flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      <span className="text-xs text-text-muted select-none">•</span>

      <input
        ref={(el) => registerInput(bullet.id, el)}
        type="text"
        value={bullet.text}
        onChange={(e) => onUpdate(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          } else if (e.key === "Backspace" && bullet.text === "") {
            e.preventDefault();
            onBackspaceEmpty();
          }
        }}
        placeholder="Tulis pencapaian atau tugas (**tebal**, *miring*)"
        aria-label={`Bullet ${index + 1}`}
        className="min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
      />

      <button
        type="button"
        onClick={onRemove}
        aria-label={`Hapus bullet ${index + 1}`}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-danger focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

type BulletListProps = {
  sectionId: string;
  blockId: string;
  bullets: EntryBullet[];
};

export function BulletList({ sectionId, blockId, bullets }: BulletListProps) {
  const addEntryBullet = useResumeStore((s) => s.addEntryBullet);
  const updateEntryBullet = useResumeStore((s) => s.updateEntryBullet);
  const removeEntryBullet = useResumeStore((s) => s.removeEntryBullet);
  const reorderEntryBullets = useResumeStore((s) => s.reorderEntryBullets);

  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const registerInput = (id: string, el: HTMLInputElement | null) => {
    if (el) {
      inputRefs.current.set(id, el);
    } else {
      inputRefs.current.delete(id);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderEntryBullets(sectionId, blockId, String(active.id), String(over.id));
    }
  };

  const handleAddAndFocus = (afterId?: string) => {
    const newId = addEntryBullet(sectionId, blockId, afterId);
    if (newId) {
      requestAnimationFrame(() => {
        inputRefs.current.get(newId)?.focus();
      });
    }
  };

  const handleBackspaceEmpty = (idx: number, bulletId: string) => {
    const prevBullet = bullets[idx - 1];
    removeEntryBullet(sectionId, blockId, bulletId);
    if (prevBullet) {
      requestAnimationFrame(() => {
        inputRefs.current.get(prevBullet.id)?.focus();
      });
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-text-muted">Poin / Bullet</span>
        <button
          type="button"
          onClick={() => handleAddAndFocus()}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Plus className="h-3 w-3" />
          Tambah bullet
        </button>
      </div>

      <DndContext
        id={`cobi-bullets-${blockId}`}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        accessibility={{ announcements: createIndonesianAnnouncements("Bullet") }}
      >
        <SortableContext items={bullets.map((b) => b.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-1.5">
            {bullets.map((bul, idx) => (
              <SortableBulletRow
                key={bul.id}
                bullet={bul}
                index={idx}
                registerInput={registerInput}
                onUpdate={(text) => updateEntryBullet(sectionId, blockId, bul.id, text)}
                onEnter={() => handleAddAndFocus(bul.id)}
                onBackspaceEmpty={() => handleBackspaceEmpty(idx, bul.id)}
                onRemove={() => removeEntryBullet(sectionId, blockId, bul.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

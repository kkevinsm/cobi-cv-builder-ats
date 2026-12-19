"use client";

import type { EntryBlock } from "@/lib/schema/resume";
import { useResumeStore } from "@/lib/store/resume-store";
import { BulletList } from "./BulletList";

type EntryFormProps = {
  sectionId: string;
  block: EntryBlock;
};

export function EntryForm({ sectionId, block }: EntryFormProps) {
  const updateBlock = useResumeStore((s) => s.updateBlock);

  const patchEntry = (patch: Partial<EntryBlock>) => {
    updateBlock(sectionId, block.id, (prev) => {
      if (prev.type !== "entry") return prev;
      return { ...prev, ...patch };
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-text-muted">
            Judul / Posisi / Gelar
          </label>
          <input
            type="text"
            value={block.title}
            onChange={(e) => patchEntry({ title: e.target.value })}
            placeholder="Software Engineer Intern"
            className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-text-muted">
            Organisasi / Perusahaan / Kampus
          </label>
          <input
            type="text"
            value={block.organization ?? ""}
            onChange={(e) => patchEntry({ organization: e.target.value })}
            placeholder="PT Teknologi Nusantara"
            className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-text-muted">
            Subjudul (opsional, miring)
          </label>
          <input
            type="text"
            value={block.subtitle ?? ""}
            onChange={(e) => patchEntry({ subtitle: e.target.value })}
            placeholder="Backend Team / GPA: 3.85"
            className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-text-muted">
            Lokasi (opsional)
          </label>
          <input
            type="text"
            value={block.location ?? ""}
            onChange={(e) => patchEntry({ location: e.target.value })}
            placeholder="Jakarta, Indonesia"
            className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:items-end">
        <div>
          <label className="mb-1 block text-xs font-medium text-text-muted">Mulai</label>
          <input
            type="month"
            value={block.start ?? ""}
            onChange={(e) => patchEntry({ start: e.target.value })}
            className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text tabular-nums focus:border-primary focus:bg-surface focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-text-muted">Selesai</label>
          <input
            type="month"
            value={block.current ? "" : (block.end ?? "")}
            disabled={block.current}
            onChange={(e) => patchEntry({ end: e.target.value })}
            className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text tabular-nums focus:border-primary focus:bg-surface focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        <label className="flex h-9 cursor-pointer items-center gap-2 text-xs font-medium text-text">
          <input
            type="checkbox"
            checked={block.current}
            onChange={(e) => patchEntry({ current: e.target.checked })}
            className="h-4 w-4 rounded border-border accent-primary"
          />
          Masih berlangsung
        </label>
      </div>

      <BulletList sectionId={sectionId} blockId={block.id} bullets={block.bullets} />
    </div>
  );
}

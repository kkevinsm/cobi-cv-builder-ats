import type { Announcements } from "@dnd-kit/core";

export function createIndonesianAnnouncements(itemLabel: string): Announcements {
  return {
    onDragStart({ active }) {
      return `${itemLabel} ${active.id} diangkat. Gunakan tombol panah untuk memindahkan.`;
    },
    onDragOver({ active, over }) {
      if (over) {
        return `${itemLabel} ${active.id} dipindahkan ke posisi ${over.id}.`;
      }
      return `${itemLabel} ${active.id} tidak lagi berada di area target.`;
    },
    onDragEnd({ active, over }) {
      if (over) {
        return `${itemLabel} ${active.id} diletakkan di posisi ${over.id}.`;
      }
      return `${itemLabel} ${active.id} dilepaskan.`;
    },
    onDragCancel({ active }) {
      return `Pemindahan ${itemLabel} ${active.id} dibatalkan.`;
    },
  };
}

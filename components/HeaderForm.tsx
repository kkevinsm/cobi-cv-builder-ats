"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useResumeStore } from "@/lib/store/resume-store";

export function HeaderForm() {
  const [open, setOpen] = useState(true);
  const header = useResumeStore((s) => s.resume.header);
  const updateHeader = useResumeStore((s) => s.updateHeader);
  const addHeaderLink = useResumeStore((s) => s.addHeaderLink);
  const updateHeaderLink = useResumeStore((s) => s.updateHeaderLink);
  const removeHeaderLink = useResumeStore((s) => s.removeHeaderLink);

  return (
    <section className="rounded-xl border border-border bg-surface">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left font-medium text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-xl"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          {open ? <ChevronDown className="h-4 w-4 text-text-muted" /> : <ChevronRight className="h-4 w-4 text-text-muted" />}
          Header & Kontak
        </span>
        <span className="text-xs text-text-muted truncate max-w-44">
          {header.fullName || "Belum diisi"}
        </span>
      </button>

      {open ? (
        <div className="space-y-3 border-t border-border px-4 py-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-muted" htmlFor="cv-fullname">
              Nama lengkap
            </label>
            <input
              id="cv-fullname"
              type="text"
              value={header.fullName}
              onChange={(e) => updateHeader({ fullName: e.target.value })}
              placeholder="Kevin Safrisal Maulana"
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-muted" htmlFor="cv-headline">
              Headline (opsional)
            </label>
            <input
              id="cv-headline"
              type="text"
              value={header.headline ?? ""}
              onChange={(e) => updateHeader({ headline: e.target.value })}
              placeholder="Software Engineer"
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-muted" htmlFor="cv-email">
                Email
              </label>
              <input
                id="cv-email"
                type="email"
                value={header.email ?? ""}
                onChange={(e) => updateHeader({ email: e.target.value })}
                placeholder="nama@email.com"
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-text-muted" htmlFor="cv-phone">
                Nomor telepon
              </label>
              <input
                id="cv-phone"
                type="tel"
                value={header.phone ?? ""}
                onChange={(e) => updateHeader({ phone: e.target.value })}
                placeholder="+62 812-0000-0000"
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-muted" htmlFor="cv-location">
              Lokasi
            </label>
            <input
              id="cv-location"
              type="text"
              value={header.location ?? ""}
              onChange={(e) => updateHeader({ location: e.target.value })}
              placeholder="Surabaya, Indonesia"
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-muted">Tautan (LinkedIn, GitHub, dll.)</span>
              <button
                type="button"
                onClick={addHeaderLink}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah tautan
              </button>
            </div>

            {header.links.map((link, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={link.label ?? ""}
                  onChange={(e) => updateHeaderLink(idx, { label: e.target.value })}
                  placeholder="Label"
                  aria-label={`Label tautan ${idx + 1}`}
                  className="w-24 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
                />
                <input
                  type="text"
                  value={link.url}
                  onChange={(e) => updateHeaderLink(idx, { url: e.target.value })}
                  placeholder="github.com/username"
                  aria-label={`URL tautan ${idx + 1}`}
                  className="min-w-0 flex-1 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeHeaderLink(idx)}
                  aria-label={`Hapus tautan ${idx + 1}`}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

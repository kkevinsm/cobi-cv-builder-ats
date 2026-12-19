"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  AlignJustify,
  AlignLeft,
  ChevronDown,
  Check,
  Maximize,
  Minus,
  MoreHorizontal,
  Plus,
  SlidersHorizontal,
  StretchVertical,
} from "lucide-react";
import { FONT_LIST, FONT_METAS } from "@/lib/schema/fonts";
import type { FontId, ResumeStyle } from "@/lib/schema/resume";
import { useResumeStore } from "@/lib/store/resume-store";

const round = (n: number) => Math.round(n * 100) / 100;

/** Loads each CV font's regular face so the picker can preview every name in its own typeface. */
const FONT_FACE_CSS = FONT_LIST.map(
  (f) =>
    `@font-face{font-family:"cvf-${f.id}";src:url("/fonts/${f.folder}/${f.files.regular}") format("truetype");font-display:swap;}`
).join("");

const btn =
  "inline-flex h-8 items-center justify-center rounded-md text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-30";

function Stepper({
  label,
  value,
  min,
  max,
  step,
  unit = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-text-muted">{label}</span>
      <div className="flex items-center rounded-md border border-border bg-surface-2">
        <button
          type="button"
          aria-label={`Kurangi ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, round(value - step)))}
          className={`${btn} w-7`}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-14 text-center text-xs font-medium tabular-nums text-text">
          {value}
          {unit}
        </span>
        <button
          type="button"
          aria-label={`Tambah ${label}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, round(value + step)))}
          className={`${btn} w-7`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function Popover({
  label,
  icon,
  children,
  width = 260,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
  width?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`${btn} w-8 ${open ? "bg-primary-soft text-primary" : ""}`}
      >
        {icon}
      </button>
      {open ? (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          style={{ width }}
          className="absolute right-0 top-full z-30 mt-2 space-y-2.5 rounded-xl border border-border bg-surface p-3 shadow-lg"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col rounded-md border border-border bg-surface-2 p-0.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`rounded px-2 py-1 text-xs font-medium ${
            value === v ? "bg-primary text-primary-fg" : "text-text-muted hover:text-text"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function FontPicker({ value, onChange }: { value: FontId; onChange: (f: FontId) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const meta = FONT_METAS[value];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Font CV: ${meta.uiName}`}
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 w-44 items-center justify-between gap-2 rounded-md border border-border bg-surface-2 px-2.5 text-sm text-text hover:bg-surface focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span className="truncate" style={{ fontFamily: `"cvf-${value}", sans-serif` }}>
          {meta.uiName}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
      </button>
      {open ? (
        <ul
          role="listbox"
          aria-label="Pilih font CV"
          className="absolute left-0 top-full z-30 mt-2 max-h-72 w-64 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-lg"
        >
          {FONT_LIST.map((f) => (
            <li key={f.id} role="option" aria-selected={f.id === value}>
              <button
                type="button"
                onClick={() => {
                  onChange(f.id);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-base text-text hover:bg-surface-2"
                style={{ fontFamily: `"cvf-${f.id}", sans-serif` }}
              >
                <span className="truncate">{f.uiName}</span>
                {f.id === value ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const SPACING_PRESETS: { label: string; v: Pick<ResumeStyle, "lineHeight" | "sectionGap" | "itemGap" | "bulletGap"> }[] = [
  { label: "Rapat", v: { lineHeight: 1.05, sectionGap: 0.5, itemGap: 0.2, bulletGap: 0.05 } },
  { label: "Normal", v: { lineHeight: 1.15, sectionGap: 0.7, itemGap: 0.3, bulletGap: 0.15 } },
  { label: "Longgar", v: { lineHeight: 1.3, sectionGap: 1.0, itemGap: 0.5, bulletGap: 0.3 } },
];

export function StyleToolbar() {
  const [open, setOpen] = useState(true);
  const style = useResumeStore((s) => s.resume.style);
  const updateStyle = useResumeStore((s) => s.updateStyle);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka pengaturan gaya"
        title="Pengaturan gaya"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-text shadow-sm hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <SlidersHorizontal className="h-4 w-4" />
      </button>
    );
  }

  return (
    <div
      role="toolbar"
      aria-label="Pengaturan gaya CV"
      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface px-2 py-1.5 shadow-sm"
    >
      <style>{FONT_FACE_CSS}</style>

      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Sembunyikan pengaturan gaya"
        title="Sembunyikan"
        className={`${btn} w-8`}
      >
        <SlidersHorizontal className="h-4 w-4" />
      </button>

      <span className="mx-0.5 h-5 w-px bg-border" aria-hidden />

      <FontPicker value={style.font} onChange={(font) => updateStyle({ font })} />

      <div className="flex items-center rounded-md border border-border bg-surface-2">
        <button
          type="button"
          aria-label="Perkecil ukuran teks"
          disabled={style.bodySize <= 9}
          onClick={() => updateStyle({ bodySize: Math.max(9, round(style.bodySize - 0.5)) })}
          className={`${btn} w-7`}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span
          className="w-9 text-center text-sm font-medium tabular-nums text-text"
          aria-label={`Ukuran teks ${style.bodySize} point`}
        >
          {style.bodySize}
        </span>
        <button
          type="button"
          aria-label="Perbesar ukuran teks"
          disabled={style.bodySize >= 12}
          onClick={() => updateStyle({ bodySize: Math.min(12, round(style.bodySize + 0.5)) })}
          className={`${btn} w-7`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <span className="mx-0.5 h-5 w-px bg-border" aria-hidden />

      <button
        type="button"
        aria-label="Rata kiri"
        title="Rata kiri"
        aria-pressed={style.align === "left"}
        onClick={() => updateStyle({ align: "left" })}
        className={`${btn} w-8 ${style.align === "left" ? "bg-primary-soft text-primary" : ""}`}
      >
        <AlignLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label="Rata kiri-kanan (justify)"
        title="Rata kiri-kanan"
        aria-pressed={style.align === "justify"}
        onClick={() => updateStyle({ align: "justify" })}
        className={`${btn} w-8 ${style.align === "justify" ? "bg-primary-soft text-primary" : ""}`}
      >
        <AlignJustify className="h-4 w-4" />
      </button>

      <span className="mx-0.5 h-5 w-px bg-border" aria-hidden />

      <Popover label="Spasi" icon={<StretchVertical className="h-4 w-4" />}>
        <div className="grid grid-cols-3 gap-1">
          {SPACING_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => updateStyle(p.v)}
              className="rounded-md border border-border bg-surface-2 py-1 text-xs font-medium text-text hover:border-primary"
            >
              {p.label}
            </button>
          ))}
        </div>
        <Stepper label="Spasi baris" value={style.lineHeight} min={1} max={1.8} step={0.1} onChange={(lineHeight) => updateStyle({ lineHeight })} />
        <Stepper label="Jarak antar section" value={style.sectionGap} min={0.2} max={2} step={0.1} onChange={(sectionGap) => updateStyle({ sectionGap })} />
        <Stepper label="Jarak antar entri" value={style.itemGap} min={0} max={1.5} step={0.1} onChange={(itemGap) => updateStyle({ itemGap })} />
        <Stepper label="Jarak antar bullet" value={style.bulletGap} min={0} max={0.8} step={0.1} onChange={(bulletGap) => updateStyle({ bulletGap })} />
        <p className="text-[11px] text-text-muted">Jarak dihitung dalam kelipatan ukuran teks.</p>
      </Popover>

      <Popover label="Halaman & margin" icon={<Maximize className="h-4 w-4" />}>
        <Stepper label="Margin" value={style.marginIn} min={0.5} max={1} step={0.05} unit=" in" onChange={(marginIn) => updateStyle({ marginIn })} />
        <div>
          <span className="mb-1 block text-xs text-text-muted">Ukuran kertas</span>
          <Segmented
            label="Ukuran kertas"
            value={style.paper}
            options={[["A4", "A4"], ["LETTER", "Letter"]]}
            onChange={(paper) => updateStyle({ paper })}
          />
        </div>
      </Popover>

      <Popover label="Pengaturan lainnya" icon={<MoreHorizontal className="h-4 w-4" />} width={290}>
        <Stepper label="Ukuran nama" value={style.nameSize} min={14} max={22} step={0.5} unit=" pt" onChange={(nameSize) => updateStyle({ nameSize })} />
        <Stepper label="Ukuran judul section" value={style.headingSize} min={10} max={13} step={0.5} unit=" pt" onChange={(headingSize) => updateStyle({ headingSize })} />
        <div>
          <span className="mb-1 block text-xs text-text-muted">Huruf judul section</span>
          <Segmented
            label="Huruf judul section"
            value={style.headingCase}
            options={[["upper", "KAPITAL"], ["title", "Sesuai judul"]]}
            onChange={(headingCase) => updateStyle({ headingCase })}
          />
        </div>
        <div>
          <span className="mb-1 block text-xs text-text-muted">Format tanggal</span>
          <Segmented
            label="Format tanggal"
            value={style.dateFormat}
            options={[["MMM YYYY", "Sep 2026"], ["MM/YYYY", "09/2026"], ["MMMM YYYY", "September 2026"]]}
            onChange={(dateFormat) => updateStyle({ dateFormat })}
          />
        </div>
        <div>
          <span className="mb-1 block text-xs text-text-muted">Bahasa label CV</span>
          <Segmented
            label="Bahasa label CV"
            value={style.locale}
            options={[["en", "Present"], ["id", "Sekarang"]]}
            onChange={(locale) => updateStyle({ locale })}
          />
        </div>
        {!FONT_METAS[style.font].hasCommercialEquivalent ? (
          <p className="text-[11px] text-text-muted">Word dapat mengganti font ini bila tidak terpasang di perangkat.</p>
        ) : null}
      </Popover>
    </div>
  );
}

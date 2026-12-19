"use client";

import { useState } from "react";
import { ChevronDown, Minus, Plus, SlidersHorizontal } from "lucide-react";
import { FONT_LIST, FONT_METAS } from "@/lib/schema/fonts";
import type { FontId, ResumeStyle } from "@/lib/schema/resume";
import { useResumeStore } from "@/lib/store/resume-store";

type StepperProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (next: number) => void;
};

function Stepper({ label, value, min, max, step, unit = "", onChange }: StepperProps) {
  const round = (n: number) => Math.round(n * 100) / 100;
  const dec = () => onChange(Math.max(min, round(value - step)));
  const inc = () => onChange(Math.min(max, round(value + step)));

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-text-muted">{label}</span>
      <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-0.5">
        <button
          type="button"
          onClick={dec}
          disabled={value <= min}
          aria-label={`Kurangi ${label}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text hover:bg-surface disabled:opacity-30"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-16 text-center text-xs font-medium text-text tabular-nums">
          {value}
          {unit}
        </span>
        <button
          type="button"
          onClick={inc}
          disabled={value >= max}
          aria-label={`Tambah ${label}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text hover:bg-surface disabled:opacity-30"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function StylePanel() {
  const [open, setOpen] = useState(true);
  const style = useResumeStore((s) => s.resume.style);
  const updateStyle = useResumeStore((s) => s.updateStyle);

  const selectedFontMeta = FONT_METAS[style.font];

  return (
    <section
      className={
        open
          ? "flex max-h-[45vh] flex-col rounded-xl border border-border bg-surface shadow-sm"
          : "inline-flex rounded-xl border border-border bg-surface shadow-sm"
      }
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Sembunyikan Gaya & tata letak" : "Buka Gaya & tata letak"}
        title={open ? "Sembunyikan" : "Gaya & tata letak"}
        className={
          open
            ? "flex w-full shrink-0 items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
            : "inline-flex h-10 w-10 items-center justify-center rounded-xl text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
        }
      >
        {open ? (
          <>
            <span className="flex items-center gap-2">
              <ChevronDown className="h-4 w-4 text-text-muted" />
              <SlidersHorizontal className="h-4 w-4 text-text-muted" />
              Gaya & tata letak
            </span>
            <span className="text-xs font-normal text-text-muted">
              {selectedFontMeta.uiName} · {style.bodySize}pt
            </span>
          </>
        ) : (
          <SlidersHorizontal className="h-4 w-4" />
        )}
      </button>

      {open ? (
        <div className="space-y-3 overflow-y-auto border-t border-border px-4 py-3">
          <div>
            <label htmlFor="style-font" className="mb-1 block text-xs font-medium text-text-muted">
              Font CV
            </label>
            <select
              id="style-font"
              value={style.font}
              onChange={(e) => updateStyle({ font: e.target.value as FontId })}
              className="w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none"
            >
              {FONT_LIST.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.uiName}
                </option>
              ))}
            </select>
            {!selectedFontMeta.hasCommercialEquivalent ? (
              <p className="mt-1 text-xs text-text-muted">
                Catatan: Word dapat mengganti font ini bila tidak terpasang di perangkat.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Stepper
              label="Ukuran teks isi"
              value={style.bodySize}
              min={9}
              max={12}
              step={0.5}
              unit=" pt"
              onChange={(bodySize) => updateStyle({ bodySize })}
            />
            <Stepper
              label="Ukuran nama"
              value={style.nameSize}
              min={14}
              max={22}
              step={0.5}
              unit=" pt"
              onChange={(nameSize) => updateStyle({ nameSize })}
            />
            <Stepper
              label="Ukuran judul section"
              value={style.headingSize}
              min={10}
              max={13}
              step={0.5}
              unit=" pt"
              onChange={(headingSize) => updateStyle({ headingSize })}
            />
            <Stepper
              label="Spasi baris"
              value={style.lineHeight}
              min={1.0}
              max={1.4}
              step={0.05}
              onChange={(lineHeight) => updateStyle({ lineHeight })}
            />
            <Stepper
              label="Margin halaman"
              value={style.marginIn}
              min={0.5}
              max={1.0}
              step={0.05}
              unit=" in"
              onChange={(marginIn) => updateStyle({ marginIn })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <span className="mb-1 block text-xs font-medium text-text-muted">Perataan paragraf</span>
              <div className="grid grid-cols-2 rounded-lg border border-border bg-surface-2 p-0.5">
                {(
                  [
                    ["left", "Kiri"],
                    ["justify", "Justify"],
                  ] as [ResumeStyle["align"], string][]
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={style.align === val}
                    onClick={() => updateStyle({ align: val })}
                    className={`rounded-md py-1 text-xs font-medium transition-colors ${
                      style.align === val
                        ? "bg-primary text-primary-fg"
                        : "text-text-muted hover:text-text"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-xs font-medium text-text-muted">Ukuran kertas</span>
              <div className="grid grid-cols-2 rounded-lg border border-border bg-surface-2 p-0.5">
                {(["A4", "LETTER"] as ResumeStyle["paper"][]).map((paper) => (
                  <button
                    key={paper}
                    type="button"
                    aria-pressed={style.paper === paper}
                    onClick={() => updateStyle({ paper })}
                    className={`rounded-md py-1 text-xs font-medium transition-colors ${
                      style.paper === paper
                        ? "bg-primary text-primary-fg"
                        : "text-text-muted hover:text-text"
                    }`}
                  >
                    {paper === "A4" ? "A4" : "Letter"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="style-dateformat" className="mb-1 block text-xs font-medium text-text-muted">
                Format tanggal
              </label>
              <select
                id="style-dateformat"
                value={style.dateFormat}
                onChange={(e) =>
                  updateStyle({ dateFormat: e.target.value as ResumeStyle["dateFormat"] })
                }
                className="w-full rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-xs text-text focus:border-primary focus:bg-surface focus:outline-none"
              >
                <option value="MMM YYYY">Sep 2026</option>
                <option value="MM/YYYY">09/2026</option>
                <option value="MMMM YYYY">September 2026</option>
              </select>
            </div>

            <div>
              <label htmlFor="style-locale" className="mb-1 block text-xs font-medium text-text-muted">
                Bahasa label CV
              </label>
              <select
                id="style-locale"
                value={style.locale}
                onChange={(e) => updateStyle({ locale: e.target.value as ResumeStyle["locale"] })}
                className="w-full rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-xs text-text focus:border-primary focus:bg-surface focus:outline-none"
              >
                <option value="en">English (Present)</option>
                <option value="id">Indonesia (Sekarang)</option>
              </select>
            </div>
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium text-text-muted">Huruf judul section</span>
            <div className="grid grid-cols-2 rounded-lg border border-border bg-surface-2 p-0.5">
              {(
                [
                  ["upper", "KAPITAL"],
                  ["title", "Sesuai Judul"],
                ] as [ResumeStyle["headingCase"], string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={style.headingCase === val}
                  onClick={() => updateStyle({ headingCase: val })}
                  className={`rounded-md py-1 text-xs font-medium transition-colors ${
                    style.headingCase === val
                      ? "bg-primary text-primary-fg"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

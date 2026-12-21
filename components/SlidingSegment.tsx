"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

type Props<T extends string | number> = {
  value: T;
  options: [T, ReactNode][];
  onChange: (v: T) => void;
  label: string;
  /** Label tombol untuk pembaca layar, bila isi tombol bukan teks biasa. */
  getAriaLabel?: (v: T) => string;
  className?: string;
  buttonClassName?: string;
};

/** Grup pilihan dengan penanda aktif yang meluncur ke pilihan baru. */
export function SlidingSegment<T extends string | number>({
  value,
  options,
  onChange,
  label,
  getAriaLabel,
  className = "",
  buttonClassName = "",
}: Props<T>) {
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const active = root.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (active) setBox({ left: active.offsetLeft, width: active.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (root.current) ro.observe(root.current);
    return () => ro.disconnect();
  }, [value, options.length]);

  // animasi baru dinyalakan setelah ukuran pertama terpasang, supaya penanda tidak meluncur dari kiri saat dimuat
  useLayoutEffect(() => {
    if (box && !animate) {
      const id = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(id);
    }
  }, [box, animate]);

  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      className={`relative inline-flex rounded-md border border-border bg-surface-2 p-0.5 ${className}`}
    >
      {box ? (
        <span
          aria-hidden
          className="absolute bottom-0.5 top-0.5 rounded bg-primary shadow-sm"
          style={{
            left: box.left,
            width: box.width,
            transition: animate ? "left 220ms cubic-bezier(.4,0,.2,1), width 220ms cubic-bezier(.4,0,.2,1)" : "none",
          }}
        />
      ) : null}
      {options.map(([v, content]) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          aria-label={getAriaLabel?.(v)}
          onClick={() => onChange(v)}
          className={`relative z-10 flex-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium tabular-nums transition-colors ${
            value === v ? "text-primary-fg" : "text-text-muted hover:text-text"
          } ${buttonClassName}`}
        >
          {content}
        </button>
      ))}
    </div>
  );
}

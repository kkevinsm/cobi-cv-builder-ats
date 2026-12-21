"use client";

import { useRef } from "react";
import { canQueryLocalFonts, useCalibri } from "@/lib/fonts/calibri";

/** Calibri berlisensi Microsoft, jadi file diambil dari perangkat pengguna dan tidak ikut aplikasi. */
export function CalibriNotice() {
  const error = useCalibri((s) => s.error);
  const fromDevice = useCalibri((s) => s.fromDevice);
  const fromFiles = useCalibri((s) => s.fromFiles);
  const input = useRef<HTMLInputElement>(null);
  const btn =
    "rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary";

  return (
    <div role="status" className="mx-auto mb-4 max-w-xl rounded-xl border border-border bg-surface p-3 text-sm text-text">
      <p className="font-medium">Calibri belum dimuat di peramban ini</p>
      <p className="mt-1 text-xs text-text-muted">
        Calibri font berlisensi Microsoft, jadi tidak disertakan aplikasi. Pratinjau dan PDF sementara memakai Arial
        (Arimo). File DOCX tetap memakai Calibri asli di Word. Muat Calibri dari perangkatmu; file hanya disimpan di
        peramban ini.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {canQueryLocalFonts() ? (
          <button type="button" className={btn} onClick={() => void fromDevice()}>
            Muat dari perangkat
          </button>
        ) : null}
        <button type="button" className={btn} onClick={() => input.current?.click()}>
          Pilih file Calibri…
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept=".ttf,.otf"
          aria-label="Berkas font Calibri"
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (list.length) void fromFiles(list);
          }}
        />
      </div>
      <p className="mt-2 text-[11px] text-text-muted">
        Pilih Calibri.ttf (wajib), Calibrib.ttf, Calibrii.ttf, Calibriz.ttf. Di Mac dengan Word: Word.app → Contents →
        Resources → DFonts. Di Windows: C:\Windows\Fonts.
      </p>
      {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
    </div>
  );
}

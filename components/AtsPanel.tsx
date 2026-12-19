"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ShieldCheck, X } from "lucide-react";
import type { Resume } from "@/lib/schema/resume";
import { runAtsChecks, type AtsSeverity } from "@/lib/ats/rules";

const DOT: Record<AtsSeverity, string> = { error: "bg-danger", warn: "bg-warning", info: "bg-text-muted" };

function focusTarget(id?: string) {
  const el = id ? document.getElementById(id) : null;
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.focus();
}

export function AtsPanel({ resume, pageCount }: { resume: Resume; pageCount: number }) {
  const [open, setOpen] = useState(false);
  const issues = useMemo(() => runAtsChecks(resume, { pageCount }), [resume, pageCount]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-text hover:border-primary"
      >
        <ShieldCheck className="h-3.5 w-3.5" />
        Cek ATS
        <span className={`rounded-full px-1.5 tabular-nums ${issues.length ? "bg-primary-soft text-warning" : "bg-primary-soft text-primary"}`}>
          {issues.length}
        </span>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Hasil cek ATS"
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className="absolute right-0 z-30 mt-2 w-80 max-w-[90vw] rounded-xl border border-border bg-surface p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Cek ATS</h2>
            <button type="button" aria-label="Tutup" onClick={() => setOpen(false)} className="text-text-muted hover:text-text">
              <X className="h-4 w-4" />
            </button>
          </div>
          {issues.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-text-muted">
              <CheckCircle2 className="h-4 w-4 text-primary" /> Tidak ada masalah ditemukan.
            </p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-auto">
              {issues.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    disabled={!i.target}
                    onClick={() => { focusTarget(i.target); setOpen(false); }}
                    className="flex w-full gap-2 rounded-lg p-1.5 text-left text-xs hover:bg-surface-2 disabled:cursor-default"
                  >
                    <span aria-hidden className={`mt-1 h-2 w-2 shrink-0 rounded-full ${DOT[i.severity]}`} />
                    <span>
                      <span className="block text-text">{i.message}</span>
                      {i.suggestion ? <span className="block text-text-muted">{i.suggestion}</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

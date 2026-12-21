"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { Bold, Italic, Underline } from "lucide-react";
import { parseInlineRuns, serializeInlineRuns, type InlineRun } from "@/lib/render/layout";

const escapeHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function toHtml(value: string): string {
  return parseInlineRuns(value)
    .map((r) => {
      let h = escapeHtml(r.text).replace(/\n/g, "<br>");
      if (r.bold) h = `<b>${h}</b>`;
      if (r.italic) h = `<i>${h}</i>`;
      if (r.underline) h = `<u>${h}</u>`;
      return h;
    })
    .join("");
}

type Fmt = Pick<InlineRun, "bold" | "italic" | "underline">;

function domToRuns(root: HTMLElement): InlineRun[] {
  const runs: InlineRun[] = [];
  const push = (text: string, f: Fmt) => {
    if (!text) return;
    const last = runs[runs.length - 1];
    if (last && last.bold === f.bold && last.italic === f.italic && last.underline === f.underline) last.text += text;
    else runs.push({ text, ...f });
  };
  const walk = (node: Node, f: Fmt) => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE) return push(n.textContent ?? "", f);
      if (!(n instanceof HTMLElement)) return;
      if (n.tagName === "BR") return push("\n", f);
      const st = n.style;
      const next: Fmt = {
        bold: f.bold || n.tagName === "B" || n.tagName === "STRONG" || st.fontWeight === "bold" || Number(st.fontWeight) >= 600,
        italic: f.italic || n.tagName === "I" || n.tagName === "EM" || st.fontStyle === "italic",
        underline: f.underline || n.tagName === "U" || st.textDecorationLine.includes("underline") || st.textDecoration.includes("underline"),
      };
      const block = n.tagName === "DIV" || n.tagName === "P";
      const before = runs.map((r) => r.text).join("");
      if (block && before && !before.endsWith("\n")) push("\n", f);
      walk(n, next);
    });
  };
  walk(root, { bold: false, italic: false, underline: false });
  return runs;
}

function readValue(el: HTMLElement, multiline: boolean): string {
  let runs = domToRuns(el);
  if (!multiline) runs = runs.map((r) => ({ ...r, text: r.text.replace(/\n+/g, " ") }));
  else {
    const last = runs[runs.length - 1];
    if (last) last.text = last.text.replace(/\n+$/, "");
  }
  return serializeInlineRuns(runs);
}

const FORMATS = [
  { cmd: "bold", label: "Tebal", key: "B", Icon: Bold },
  { cmd: "italic", label: "Miring", key: "I", Icon: Italic },
  { cmd: "underline", label: "Garis bawah", key: "U", Icon: Underline },
] as const;

type Props = {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  ariaLabel: string;
  multiline?: boolean;
  className?: string;
  fieldRef?: Ref<HTMLDivElement>;
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
};

/** Kolom teks dengan tombol Tebal/Miring/Garis bawah. Nilai tersimpan memakai penanda inline, tetapi tidak pernah tampil ke pengguna. */
export function RichTextField({ value, onChange, placeholder, ariaLabel, multiline = false, className = "", fieldRef, onKeyDown }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState<Record<string, boolean>>({});
  const [empty, setEmpty] = useState(!value);

  useImperativeHandle(fieldRef, () => el.current as HTMLDivElement, []);

  // Tulis ulang DOM hanya bila nilai berubah dari luar (undo/redo, impor); selama mengetik DOM sudah benar.
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    const normalized = serializeInlineRuns(parseInlineRuns(value));
    if (readValue(node, multiline) !== normalized) node.innerHTML = toHtml(value);
    setEmpty(!value);
  }, [value, multiline]);

  useEffect(() => {
    if (!focused) return;
    const update = () =>
      setActive({ bold: document.queryCommandState("bold"), italic: document.queryCommandState("italic"), underline: document.queryCommandState("underline") });
    document.addEventListener("selectionchange", update);
    update();
    return () => document.removeEventListener("selectionchange", update);
  }, [focused]);

  const emit = () => {
    const node = el.current;
    if (!node) return;
    const next = readValue(node, multiline);
    setEmpty(!node.textContent);
    if (next !== value) onChange(next);
  };

  return (
    <div className={`relative min-w-0 ${className}`}>
      {focused ? (
        <div
          role="toolbar"
          aria-label="Format teks"
          className="cobi-pop absolute -top-8 right-0 z-20 flex gap-0.5 rounded-md border border-border bg-surface p-0.5 shadow-md"
        >
          {FORMATS.map(({ cmd, label, key, Icon }) => (
            <button
              key={cmd}
              type="button"
              aria-label={`${label} (Ctrl/Cmd+${key})`}
              title={`${label} (Ctrl/Cmd+${key})`}
              aria-pressed={Boolean(active[cmd])}
              // mousedown + preventDefault agar seleksi di kolom tidak hilang saat tombol ditekan
              onMouseDown={(e) => {
                e.preventDefault();
                document.execCommand(cmd);
                emit();
              }}
              className={`inline-flex h-6 w-6 items-center justify-center rounded text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary ${
                active[cmd] ? "bg-primary-soft text-primary" : ""
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      ) : null}
      {empty ? (
        <span aria-hidden className="pointer-events-none absolute left-2.5 top-1 text-sm text-text-muted opacity-70">
          {placeholder}
        </span>
      ) : null}
      <div
        ref={el}
        role="textbox"
        aria-multiline={multiline}
        aria-label={ariaLabel}
        contentEditable
        suppressContentEditableWarning
        spellCheck
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onInput={emit}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, multiline ? text : text.replace(/\s*\n+\s*/g, " "));
        }}
        onKeyDown={(e) => {
          if (!multiline && e.key === "Enter") e.preventDefault();
          onKeyDown?.(e);
        }}
        className={`min-h-[1.9rem] w-full whitespace-pre-wrap break-words rounded-md border border-border bg-surface-2 px-2.5 py-1 text-sm text-text focus:border-primary focus:bg-surface focus:outline-none ${
          multiline ? "min-h-[4.6rem]" : ""
        }`}
      />
    </div>
  );
}

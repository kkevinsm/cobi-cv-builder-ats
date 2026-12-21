import type { Header, ResumeStyle } from "@/lib/schema/resume";

export type InlineRun = {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
};

const MONTHS_SHORT_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTHS_LONG_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTHS_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const MONTHS_LONG_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function formatYearMonth(
  value: string | undefined,
  format: ResumeStyle["dateFormat"],
  locale: ResumeStyle["locale"]
): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";

  const match = /^(\d{4})(?:-(\d{1,2}))?$/.exec(trimmed);
  if (!match) return trimmed;

  const year = match[1];
  const monthStr = match[2];
  if (!monthStr) return year;

  const monthNum = Number.parseInt(monthStr, 10);
  if (Number.isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
    return trimmed;
  }

  const idx = monthNum - 1;
  if (format === "MM/YYYY") {
    return `${String(monthNum).padStart(2, "0")}/${year}`;
  }
  if (format === "MMMM YYYY") {
    const names = locale === "id" ? MONTHS_LONG_ID : MONTHS_LONG_EN;
    return `${names[idx]} ${year}`;
  }
  const names = locale === "id" ? MONTHS_SHORT_ID : MONTHS_SHORT_EN;
  return `${names[idx]} ${year}`;
}

export function formatDateRange(
  start: string | undefined,
  end: string | undefined,
  current: boolean,
  format: ResumeStyle["dateFormat"],
  locale: ResumeStyle["locale"]
): string {
  const startText = formatYearMonth(start, format, locale);
  const presentLabel = locale === "id" ? "Sekarang" : "Present";
  const endText = current ? presentLabel : formatYearMonth(end, format, locale);

  if (startText && endText) {
    return `${startText} - ${endText}`;
  }
  if (startText) return startText;
  if (endText) return endText;
  return "";
}

export type ContactItem = {
  text: string;
  href?: string;
};

export function normalizeUrlDisplay(rawUrl: string): { display: string; href: string } {
  const trimmed = rawUrl.trim();
  const display = trimmed.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return { display, href };
}

/** Builds a https://wa.me/<digits> link; a leading 0 is treated as Indonesia (62). */
export function whatsappHref(phone: string): string | undefined {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits.length >= 8 ? `https://wa.me/${digits}` : undefined;
}

export function formatContactItems(header: Header): ContactItem[] {
  const items: ContactItem[] = [];

  if (header.location?.trim()) {
    items.push({ text: header.location.trim() });
  }
  if (header.phone?.trim()) {
    const phone = header.phone.trim();
    items.push({ text: phone, href: whatsappHref(phone) });
  }
  if (header.email?.trim()) {
    const email = header.email.trim();
    items.push({ text: email, href: `mailto:${email}` });
  }
  for (const link of header.links) {
    if (!link.url.trim()) continue;
    const { display, href } = normalizeUrlDisplay(link.url);
    items.push({ text: display, href });
  }

  return items;
}

export function formatSectionTitle(
  title: string,
  headingCase: ResumeStyle["headingCase"]
): string {
  return headingCase === "upper" ? title.toUpperCase() : title;
}

export function formatEntryTitle(title: string, organization?: string): string {
  const t = title.trim();
  const org = organization?.trim();
  if (t && org) return `${t}, ${org}`;
  return t || org || "";
}

export function formatEntrySubtitle(subtitle?: string, location?: string): string {
  const sub = subtitle?.trim();
  const loc = location?.trim();
  if (sub && loc) return `${sub} | ${loc}`;
  return sub || loc || "";
}

// Penanda tersimpan: **tebal**, *miring*, ***tebal miring***, __garis bawah__; garis miring terbalik di depan * _ atau garis miring itu sendiri = karakter biasa.
// Pengguna tidak pernah melihat penanda ini: editor teks kaya (RichTextField) membaca dan menulisnya.
const ESCAPABLE = ["*", "_", "\\"];
const ESC_CHARS = ["\uE000", "\uE001", "\uE002"];
const unescapeText = (t: string) => t.replace(/[\uE000-\uE002]/g, (c) => ESCAPABLE[c.charCodeAt(0) - 0xe000]);

function parseBoldItalic(input: string, underline: boolean): InlineRun[] {
  const runs: InlineRun[] = [];
  const tokenRegex = /(\*\*\*[^*]+?\*\*\*|\*\*[^*]+?\*\*|\*[^*]+?\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const push = (text: string, bold: boolean, italic: boolean) => {
    if (text) runs.push({ text: unescapeText(text), bold, italic, underline });
  };

  while ((match = tokenRegex.exec(input)) !== null) {
    push(input.slice(lastIndex, match.index), false, false);
    const token = match[0];
    if (token.startsWith("***")) push(token.slice(3, -3), true, true);
    else if (token.startsWith("**")) push(token.slice(2, -2), true, false);
    else push(token.slice(1, -1), false, true);
    lastIndex = match.index + token.length;
  }
  push(input.slice(lastIndex), false, false);
  return runs;
}

/** Membaca penanda inline. Penanda yang tidak berpasangan tetap menjadi teks biasa. */
export function parseInlineRuns(input: string): InlineRun[] {
  if (!input) return [];
  const escaped = input.replace(/\\([*_\\])/g, (_m, c: string) => ESC_CHARS[ESCAPABLE.indexOf(c)]);

  const runs: InlineRun[] = [];
  const underlineRegex = /__(.+?)__/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = underlineRegex.exec(escaped)) !== null) {
    runs.push(...parseBoldItalic(escaped.slice(last, m.index), false));
    runs.push(...parseBoldItalic(m[1], true));
    last = m.index + m[0].length;
  }
  runs.push(...parseBoldItalic(escaped.slice(last), false));
  return runs;
}

/** Kebalikan parseInlineRuns: run berformat -> string tersimpan. */
export function serializeInlineRuns(runs: InlineRun[]): string {
  return runs
    .filter((r) => r.text)
    .map((r) => {
      let t = r.text.replace(/([*_\\])/g, "\\$1");
      const mark = r.bold && r.italic ? "***" : r.bold ? "**" : r.italic ? "*" : "";
      // penanda tidak boleh menempel pada spasi di tepi, agar tetap terbaca sebagai pasangan
      const lead = /^\s*/.exec(t)![0];
      const trail = /\s*$/.exec(t.slice(lead.length))![0];
      const core = t.slice(lead.length, t.length - trail.length);
      if (!core) return t;
      t = `${lead}${mark}${core}${mark}${trail}`;
      return r.underline ? `${lead}__${t.trim()}__${trail}` : t;
    })
    .join("");
}

export function getDefaultExportFilename(
  fullName: string,
  year = new Date().getFullYear(),
  ext: "pdf" | "docx" = "pdf"
): string {
  const cleaned = fullName
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const namePart = cleaned || "COBI";
  return `CV_${namePart}_${year}.${ext}`;
}

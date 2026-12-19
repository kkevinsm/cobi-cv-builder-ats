import type { Header, ResumeStyle } from "@/lib/schema/resume";

export type InlineRun = {
  text: string;
  bold: boolean;
  italic: boolean;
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

/**
 * Parses minimal inline Markdown (**bold**, *italic*, ***bold italic***).
 * Unmatched markers are preserved as literal text.
 */
export function parseInlineRuns(input: string): InlineRun[] {
  if (!input) return [];

  const runs: InlineRun[] = [];
  const tokenRegex = /(\*\*\*[^*]+?\*\*\*|\*\*[^*]+?\*\*|\*[^*]+?\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      runs.push({
        text: input.slice(lastIndex, match.index),
        bold: false,
        italic: false,
      });
    }

    const token = match[0];
    if (token.startsWith("***") && token.endsWith("***")) {
      runs.push({ text: token.slice(3, -3), bold: true, italic: true });
    } else if (token.startsWith("**") && token.endsWith("**")) {
      runs.push({ text: token.slice(2, -2), bold: true, italic: false });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      runs.push({ text: token.slice(1, -1), bold: false, italic: true });
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < input.length) {
    runs.push({
      text: input.slice(lastIndex),
      bold: false,
      italic: false,
    });
  }

  return runs;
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

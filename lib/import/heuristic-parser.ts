import {
  parseResume,
  type Block,
  type EntryBlock,
  type Header,
  type HeaderLink,
  type Resume,
  type Section,
} from "@/lib/schema/resume";
import { createId, DEFAULT_STYLE } from "@/lib/schema/templates";

const MONTH_MAP: Record<string, string> = {
  // English
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
  // Indonesian
  januari: "01",
  februari: "02",
  maret: "03",
  mei: "05",
  juni: "06",
  juli: "07",
  agu: "08",
  ags: "08",
  agustus: "08",
  okt: "10",
  oktober: "10",
  des: "12",
  desember: "12",
};

const MONTH_NAMES_PATTERN = Object.keys(MONTH_MAP).join("|");
const SINGLE_DATE_PATTERN = `(?:(?:${MONTH_NAMES_PATTERN})\\.?\\s+\\d{4}|\\d{1,2}\\/\\d{4}|\\d{4}-\\d{2}|\\d{4})`;
const PRESENT_PATTERN = `(?:present|current|now|ongoing|sekarang|saat\\s+ini|kini|masih\\s+berlangsung)`;
const RANGE_SEP_PATTERN = `(?:\\s*(?:-|–|—|to|s\\/d|s\\.d\\.|hingga|sampai)\\s*)`;

const DATE_RANGE_REGEX = new RegExp(
  `(${SINGLE_DATE_PATTERN})${RANGE_SEP_PATTERN}(${SINGLE_DATE_PATTERN}|${PRESENT_PATTERN})`,
  "i"
);

const TRAILING_DATE_RANGE_REGEX = new RegExp(
  `(?:\\(|\\[|\\||-|–|—|,)?\\s*(${SINGLE_DATE_PATTERN})${RANGE_SEP_PATTERN}(${SINGLE_DATE_PATTERN}|${PRESENT_PATTERN})\\s*(?:\\)|\\])?$`,
  "i"
);

const KNOWN_SECTION_TITLES: Record<string, string> = {
  summary: "Summary",
  "professional summary": "Summary",
  "career summary": "Summary",
  "executive summary": "Summary",
  profile: "Profile",
  about: "About",
  "about me": "About Me",
  objective: "Objective",
  "career objective": "Career Objective",
  ringkasan: "Ringkasan",
  "ringkasan profesional": "Ringkasan Profesional",
  profil: "Profil",
  "tentang saya": "Tentang Saya",

  "work experience": "Work Experience",
  experience: "Work Experience",
  "professional experience": "Professional Experience",
  "employment history": "Employment History",
  "work history": "Work History",
  "career history": "Career History",
  internships: "Internships",
  "internship experience": "Internship Experience",
  "pengalaman kerja": "Pengalaman Kerja",
  pengalaman: "Pengalaman Kerja",
  "riwayat pekerjaan": "Riwayat Pekerjaan",
  "pengalaman magang": "Pengalaman Magang",

  education: "Education",
  "academic background": "Education",
  "educational background": "Education",
  pendidikan: "Pendidikan",
  "riwayat pendidikan": "Riwayat Pendidikan",
  "latar belakang pendidikan": "Latar Belakang Pendidikan",

  projects: "Projects",
  "personal projects": "Projects",
  "selected projects": "Selected Projects",
  "key projects": "Key Projects",
  "academic projects": "Academic Projects",
  proyek: "Proyek",
  "daftar proyek": "Daftar Proyek",
  "proyek pilihan": "Proyek Pilihan",

  skills: "Skills",
  "technical skills": "Technical Skills",
  "core competencies": "Core Competencies",
  "skills & competencies": "Skills & Competencies",
  "skills, achievements & other experience": "Skills, Achievements & Other Experience",
  keahlian: "Keahlian",
  kemampuan: "Kemampuan",
  keterampilan: "Keterampilan",
  "keahlian teknis": "Keahlian Teknis",

  organisations: "Organisations",
  organizations: "Organizations",
  "organizational experience": "Organizational Experience",
  "organisational experience": "Organisational Experience",
  "leadership experience": "Leadership Experience",
  extracurricular: "Extracurricular",
  "extracurricular activities": "Extracurricular Activities",
  volunteering: "Volunteering",
  "volunteer experience": "Volunteer Experience",
  organisasi: "Organisasi",
  "pengalaman organisasi": "Pengalaman Organisasi",
  "kegiatan organisasi": "Kegiatan Organisasi",
  "pengalaman kepemimpinan": "Pengalaman Kepemimpinan",

  certifications: "Certifications",
  certificates: "Certificates",
  "licenses & certifications": "Licenses & Certifications",
  "courses & certifications": "Courses & Certifications",
  "certifications & achievements": "Certifications & Achievements",
  sertifikasi: "Sertifikasi",
  sertifikat: "Sertifikat",
  "lisensi & sertifikasi": "Lisensi & Sertifikasi",

  achievements: "Achievements",
  awards: "Awards",
  "honors & awards": "Honors & Awards",
  honors: "Honors",
  prestasi: "Prestasi",
  penghargaan: "Penghargaan",
  pencapaian: "Pencapaian",

  languages: "Languages",
  bahasa: "Bahasa",
  publications: "Publications",
  publikasi: "Publikasi",
  interests: "Interests",
  minat: "Minat",
  references: "References",
  referensi: "Referensi",
};

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,5}(?:[\s.-]?\d{2,4})?/;
const URL_REGEX =
  /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/[^\s|,;•·]+|github\.com\/[^\s|,;•·]+|gitlab\.com\/[^\s|,;•·]+|[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+\/[^\s|,;•·]*|[a-zA-Z0-9-]+\.(?:com|id|web\.id|my\.id|io|dev|org|net|co|app|me)\b(?:\/[^\s|,;•·]*)?)/gi;

const BULLET_PREFIX_REGEX = /^(?:[•\-*–—▪◦]|(?:\d{1,2}[.)]))\s+(.+)$/;
const LABELED_LINE_REGEX = /^([^:\n]{2,45}):\s+(.+)$/;

export type ParsedDateRange = {
  start?: string;
  end?: string;
  current: boolean;
  matchedText: string;
};

/**
 * Normalize a single date token (e.g. "Agu 2023", "08/2023", "2022") to "YYYY-MM" or "YYYY".
 */
export function normalizeSingleDate(raw: string): string | undefined {
  const cleaned = raw.trim().replace(/\./g, "");
  if (!cleaned) return undefined;

  // YYYY-MM
  const isoMatch = /^(\d{4})-(\d{1,2})$/.exec(cleaned);
  if (isoMatch) {
    const month = Number.parseInt(isoMatch[2], 10);
    if (month >= 1 && month <= 12) {
      return `${isoMatch[1]}-${String(month).padStart(2, "0")}`;
    }
  }

  // MM/YYYY or M/YYYY
  const slashMatch = /^(\d{1,2})\/(\d{4})$/.exec(cleaned);
  if (slashMatch) {
    const month = Number.parseInt(slashMatch[1], 10);
    if (month >= 1 && month <= 12) {
      return `${slashMatch[2]}-${String(month).padStart(2, "0")}`;
    }
  }

  // MonthName YYYY
  const wordMatch = /^([A-Za-z]+)\s+(\d{4})$/.exec(cleaned);
  if (wordMatch) {
    const month = MONTH_MAP[wordMatch[1].toLowerCase()];
    if (month) {
      return `${wordMatch[2]}-${month}`;
    }
  }

  // YYYY
  if (/^\d{4}$/.test(cleaned)) {
    return cleaned;
  }

  return undefined;
}

/**
 * Extract a date range from a line (either trailing or standalone).
 */
export function parseDateRange(
  line: string,
  trailingOnly = false
): ParsedDateRange | null {
  const regex = trailingOnly ? TRAILING_DATE_RANGE_REGEX : DATE_RANGE_REGEX;
  const match = regex.exec(line);
  if (!match) return null;

  const rawStart = match[1];
  const rawEnd = match[2];
  const start = normalizeSingleDate(rawStart);
  const isPresent = new RegExp(`^${PRESENT_PATTERN}$`, "i").test(rawEnd.trim());
  const end = isPresent ? "" : normalizeSingleDate(rawEnd);

  if (!start && !end && !isPresent) return null;

  return {
    start,
    end,
    current: isPresent,
    matchedText: match[0],
  };
}

function normalizeHeadingKey(line: string): string {
  return line
    .trim()
    .replace(/[:\-–—_=]+$/, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/**
 * Determine whether a line is a CV section heading, returning the canonical or original title.
 */
export function detectSectionHeading(line: string, lineIndex: number): string | null {
  const trimmed = line.trim();
  if (!trimmed || lineIndex === 0) return null;
  if (BULLET_PREFIX_REGEX.test(trimmed)) return null;
  if (EMAIL_REGEX.test(trimmed)) return null;

  const key = normalizeHeadingKey(trimmed);
  if (key in KNOWN_SECTION_TITLES) {
    // Preserve Title Case for known headings when input was ALL CAPS
    const stripped = trimmed.replace(/[:\-–—_=]+$/, "").trim();
    if (stripped === stripped.toUpperCase()) {
      return KNOWN_SECTION_TITLES[key];
    }
    return stripped;
  }

  // Short ALL-CAPS line heuristic for custom/unknown section headings
  const stripped = trimmed.replace(/[:\-–—_=]+$/, "").trim();
  const words = stripped.split(/\s+/).filter(Boolean);
  const hasLetters = /[A-Za-z]/.test(stripped);
  const isAllUpper =
    hasLetters && stripped === stripped.toUpperCase() && stripped !== stripped.toLowerCase();

  if (
    isAllUpper &&
    stripped.length <= 60 &&
    words.length >= 1 &&
    words.length <= 7 &&
    !parseDateRange(stripped) &&
    !LABELED_LINE_REGEX.test(trimmed)
  ) {
    return stripped;
  }

  return null;
}

function inferLinkLabel(url: string): string | undefined {
  const lower = url.toLowerCase();
  if (lower.includes("linkedin.com")) return "LinkedIn";
  if (lower.includes("github.com")) return "GitHub";
  if (lower.includes("gitlab.com")) return "GitLab";
  return undefined;
}

function looksLikeLocation(segment: string): boolean {
  const trimmed = segment.trim();
  if (!trimmed || trimmed.length > 50) return false;
  if (EMAIL_REGEX.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return false;
  if (/\d{5,}/.test(trimmed)) return false;
  if (/^[A-Za-z\s.'-]+,\s*[A-Za-z\s.'-]+$/.test(trimmed)) return true;
  return /\b(indonesia|jakarta|surabaya|bandung|yogyakarta|jogja|semarang|medan|bali|malang|singapore|remote)\b/i.test(
    trimmed
  );
}

function parseHeaderLines(lines: string[]): Header {
  const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
  if (nonEmpty.length === 0) {
    return { fullName: "", links: [] };
  }

  let fullName = "";
  let headline: string | undefined;
  let email: string | undefined;
  let phone: string | undefined;
  let location: string | undefined;
  const links: HeaderLink[] = [];
  const seenUrls = new Set<string>();

  // First line that isn't purely contact info becomes fullName
  let nameIndex = -1;
  for (let i = 0; i < nonEmpty.length; i++) {
    const line = nonEmpty[i];
    if (!EMAIL_REGEX.test(line) && !PHONE_REGEX.test(line)) {
      fullName = line;
      nameIndex = i;
      break;
    }
  }
  if (!fullName) {
    fullName = nonEmpty[0];
    nameIndex = 0;
  }

  const remainingLines = nonEmpty.filter((_, idx) => idx !== nameIndex);

  for (const line of remainingLines) {
    let working = line;

    const emailMatch = EMAIL_REGEX.exec(working);
    if (emailMatch && !email) {
      email = emailMatch[0];
      working = working.replace(emailMatch[0], " ");
    }

    // Extract URLs (skipping anything that looks like part of an email)
    const urlMatches = working.match(URL_REGEX) ?? [];
    for (const rawUrl of urlMatches) {
      const cleanedUrl = rawUrl.replace(/[.,;)]+$/, "");
      if (!cleanedUrl || cleanedUrl.includes("@")) continue;
      const key = cleanedUrl.replace(/^https?:\/\//i, "").toLowerCase();
      if (!seenUrls.has(key)) {
        seenUrls.add(key);
        const label = inferLinkLabel(cleanedUrl);
        links.push(label ? { label, url: cleanedUrl } : { url: cleanedUrl });
      }
      working = working.replace(rawUrl, " ");
    }

    const phoneMatch = PHONE_REGEX.exec(working);
    if (phoneMatch && !phone) {
      const digits = phoneMatch[0].replace(/\D/g, "");
      if (digits.length >= 8 && digits.length <= 15) {
        phone = phoneMatch[0].trim();
        working = working.replace(phoneMatch[0], " ");
      }
    }

    const segments = working
      .split(/[|•·;]/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const seg of segments) {
      if (!location && looksLikeLocation(seg)) {
        location = seg;
      } else if (!headline && seg.length <= 60 && !/\d{4}/.test(seg)) {
        headline = seg;
      }
    }
  }

  return {
    fullName,
    ...(headline ? { headline } : {}),
    ...(location ? { location } : {}),
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
    links,
  };
}

function splitTitleAndOrg(rawTitle: string): { title: string; organization?: string } {
  const cleaned = rawTitle.trim().replace(/[|,\-–—]+$/, "").trim();
  if (!cleaned) return { title: "" };

  // Prefer explicit pipe or dash separators
  for (const sep of [" | ", " — ", " – ", " - "]) {
    const idx = cleaned.indexOf(sep);
    if (idx > 0) {
      const left = cleaned.slice(0, idx).trim();
      const right = cleaned.slice(idx + sep.length).trim();
      if (left && right) {
        return { title: left, organization: right };
      }
    }
  }

  // Cobi's own format: "Title, Organization"
  const commaIdx = cleaned.indexOf(", ");
  if (commaIdx > 0) {
    const left = cleaned.slice(0, commaIdx).trim();
    const right = cleaned.slice(commaIdx + 2).trim();
    if (left && right) {
      return { title: left, organization: right };
    }
  }

  return { title: cleaned };
}

function isLikelyLabeledLine(text: string): { label: string; value: string } | null {
  const match = LABELED_LINE_REGEX.exec(text);
  if (!match) return null;

  const label = match[1].trim();
  const value = match[2].trim();
  if (!label || !value) return null;
  if (/^https?$/i.test(label)) return null;
  if (label.split(/\s+/).length > 5) return null;

  return { label, value };
}

function parseSectionBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let currentEntry: EntryBlock | null = null;
  let expectingSubtitle = false;

  const appendParagraph = (text: string) => {
    const last = blocks[blocks.length - 1];
    if (last && last.type === "paragraph") {
      last.text = `${last.text} ${text}`.trim();
    } else {
      blocks.push({
        id: createId("blk"),
        type: "paragraph",
        text,
      });
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      expectingSubtitle = false;
      continue;
    }

    // 1. Bullet line
    const bulletMatch = BULLET_PREFIX_REGEX.exec(line);
    if (bulletMatch) {
      const content = bulletMatch[1].trim();
      expectingSubtitle = false;

      if (currentEntry) {
        currentEntry.bullets.push({
          id: createId("bul"),
          text: content,
        });
      } else {
        const labeled = isLikelyLabeledLine(content);
        if (labeled) {
          blocks.push({
            id: createId("blk"),
            type: "labeledLine",
            label: labeled.label,
            value: labeled.value,
            bulleted: true,
          });
        } else {
          blocks.push({
            id: createId("blk"),
            type: "bullet",
            text: content,
          });
        }
      }
      continue;
    }

    // 2. Date range line (either standalone or trailing on an entry heading)
    const trailingDate = parseDateRange(line, true);
    if (trailingDate) {
      const leftText = line.slice(0, line.length - trailingDate.matchedText.length).trim();

      if (!leftText) {
        // Standalone date range: attach to previous paragraph/subheading if present
        const prev = blocks[blocks.length - 1];
        if (prev && (prev.type === "paragraph" || prev.type === "subheading")) {
          blocks.pop();
          const { title, organization } = splitTitleAndOrg(prev.text);
          const entry: EntryBlock = {
            id: createId("blk"),
            type: "entry",
            title,
            ...(organization ? { organization } : {}),
            start: trailingDate.start ?? "",
            end: trailingDate.end ?? "",
            current: trailingDate.current,
            bullets: [],
          };
          blocks.push(entry);
          currentEntry = entry;
          expectingSubtitle = true;
          continue;
        }
      } else {
        const { title, organization } = splitTitleAndOrg(leftText);
        const entry: EntryBlock = {
          id: createId("blk"),
          type: "entry",
          title,
          ...(organization ? { organization } : {}),
          start: trailingDate.start ?? "",
          end: trailingDate.end ?? "",
          current: trailingDate.current,
          bullets: [],
        };
        blocks.push(entry);
        currentEntry = entry;
        expectingSubtitle = true;
        continue;
      }
    }

    // 3. Subtitle / location line immediately following an entry header
    if (currentEntry && expectingSubtitle && currentEntry.bullets.length === 0) {
      expectingSubtitle = false;
      const pipeIdx = line.indexOf(" | ");
      if (pipeIdx > 0) {
        const sub = line.slice(0, pipeIdx).trim();
        const loc = line.slice(pipeIdx + 3).trim();
        if (sub) currentEntry.subtitle = sub;
        if (loc) currentEntry.location = loc;
        continue;
      }
      if (looksLikeLocation(line)) {
        currentEntry.location = line;
        continue;
      }
      if (line.length <= 90 && !line.endsWith(".")) {
        currentEntry.subtitle = line;
        continue;
      }
    }

    // 4. Subheading (short line ending with ":" and nothing after it)
    if (line.endsWith(":") && line.length <= 60 && !/\s+https?:/.test(line)) {
      currentEntry = null;
      expectingSubtitle = false;
      blocks.push({
        id: createId("blk"),
        type: "subheading",
        text: line,
      });
      continue;
    }

    // 5. LabeledLine ("Label: value")
    const labeled = isLikelyLabeledLine(line);
    if (labeled) {
      currentEntry = null;
      expectingSubtitle = false;
      blocks.push({
        id: createId("blk"),
        type: "labeledLine",
        label: labeled.label,
        value: labeled.value,
        bulleted: false,
      });
      continue;
    }

    // 6a. Plain lines under an entry are its bullets (bullet glyphs are often lost in PDF text);
    // a line is a wrapped continuation when the previous bullet has no sentence end or this one starts lowercase.
    if (currentEntry) {
      const lastBullet = currentEntry.bullets[currentEntry.bullets.length - 1];
      if (lastBullet && (!/[.!?]$/.test(lastBullet.text) || /^[a-z(]/.test(line))) {
        lastBullet.text = `${lastBullet.text} ${line}`;
      } else {
        currentEntry.bullets.push({ id: createId("bul"), text: line });
      }
      expectingSubtitle = false;
      continue;
    }

    // 6b. Fallback to paragraph (do not invent structure)
    currentEntry = null;
    expectingSubtitle = false;
    appendParagraph(line);
  }

  return blocks;
}

function detectLocale(text: string): "en" | "id" {
  const idSignals =
    /\b(pengalaman|pendidikan|keahlian|organisasi|sertifikasi|prestasi|sekarang|saat ini|agu|okt|des)\b/i;
  return idSignals.test(text) ? "id" : "en";
}

/**
 * Heuristically parse extracted CV plain text into a valid Cobi Resume object.
 * Guarantees the returned object passes `parseResume`.
 */
export function parseResumeText(rawText: string, resumeName?: string): Resume {
  const lines = rawText.replace(/\r\n?/g, "\n").split("\n");

  const headerLines: string[] = [];
  const rawSections: Array<{ title: string; lines: string[] }> = [];
  let activeSection: { title: string; lines: string[] } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    const heading = detectSectionHeading(trimmed, i);

    if (heading) {
      activeSection = { title: heading, lines: [] };
      rawSections.push(activeSection);
      continue;
    }

    if (activeSection) {
      activeSection.lines.push(trimmed);
    } else {
      headerLines.push(trimmed);
    }
  }

  const header = parseHeaderLines(headerLines);

  // If no sections were detected at all, put any remaining body lines into a General section
  const sections: Section[] = rawSections
    .map((sec) => ({
      id: createId("sec"),
      title: sec.title,
      visible: true,
      blocks: parseSectionBlocks(sec.lines),
    }))
    .filter((sec) => sec.blocks.length > 0);

  if (sections.length === 0 && rawText.trim().length > 0) {
    const fallbackLines = headerLines.slice(1).filter(Boolean);
    if (fallbackLines.length > 0) {
      sections.push({
        id: createId("sec"),
        title: "Imported Content",
        visible: true,
        blocks: parseSectionBlocks(fallbackLines),
      });
    }
  }

  const candidate: Resume = {
    schemaVersion: 1,
    id: createId("res"),
    name: resumeName?.trim() || header.fullName || "CV Impor",
    updatedAt: new Date().toISOString(),
    header,
    style: {
      ...DEFAULT_STYLE,
      locale: detectLocale(rawText),
    },
    sections,
  };

  return parseResume(candidate);
}

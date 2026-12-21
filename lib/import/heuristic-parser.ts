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

export type CanonicalSectionKind =
  | "summary"
  | "experience"
  | "education"
  | "projects"
  | "skills"
  | "organisations"
  | "certifications"
  | "achievements"
  | "languages"
  | "publications"
  | "interests"
  | "references";

const CANONICAL_SECTION_KEYWORDS: Array<{
  kind: CanonicalSectionKind;
  pattern: RegExp;
}> = [
  {
    kind: "organisations",
    pattern:
      /\b(organisasi|organisation|organisations|organization|organizations|panitia|committee|volunteer|volunteering|leadership|extracurricular|kepemimpinan)\b/i,
  },
  {
    kind: "projects",
    pattern: /\b(proyek|project|projects)\b/i,
  },
  {
    kind: "experience",
    pattern:
      /\b(pengalaman|experience|experiences|internship|internships|employment|career|work\s+history|magang)\b/i,
  },
  {
    kind: "education",
    pattern: /\b(pendidikan|education|educational|academic)\b/i,
  },
  {
    kind: "skills",
    pattern: /\b(keahlian|kemampuan|keterampilan|skills?|competencies)\b/i,
  },
  {
    kind: "summary",
    pattern: /\b(ringkasan|profil|summary|profile|about|objective|tentang\s+saya)\b/i,
  },
  {
    kind: "certifications",
    pattern: /\b(sertifikasi|sertifikat|certifications?|certificates?|licenses?)\b/i,
  },
  {
    kind: "achievements",
    pattern: /\b(prestasi|penghargaan|pencapaian|achievements?|awards?|honors?)\b/i,
  },
  {
    kind: "languages",
    pattern: /\b(bahasa|languages?)\b/i,
  },
  {
    kind: "publications",
    pattern: /\b(publikasi|publications?)\b/i,
  },
  {
    kind: "interests",
    pattern: /\b(minat|interests?)\b/i,
  },
  {
    kind: "references",
    pattern: /\b(referensi|references?)\b/i,
  },
];

const ENTRY_SECTION_KINDS = new Set<CanonicalSectionKind>([
  "experience",
  "organisations",
  "projects",
  "education",
]);

const UNDATED_ENTRY_SECTION_KINDS = new Set<CanonicalSectionKind>([
  "experience",
  "organisations",
  "projects",
]);

/**
 * Map a section heading (including slash-separated variants like "COMMITTEE/VOLUNTEER EXPERIENCE"
 * or "EDUCATION LEVEL") to a canonical section category for parser behavior.
 */
export function getCanonicalSection(title: string): CanonicalSectionKind | null {
  const key = normalizeHeadingKey(title);
  if (!key) return null;

  const segments = key
    .split(/[/&,]/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const segment of [...segments, key]) {
    for (const { kind, pattern } of CANONICAL_SECTION_KEYWORDS) {
      if (pattern.test(segment)) {
        return kind;
      }
    }
  }

  return null;
}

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

export type ImportWarningKind =
  | "undated_entry"
  | "unknown_section"
  | "empty_bullets"
  | "ambiguous_date"
  | "paragraph_in_entry_section"
  | "from_ocr";

export type ImportWarning = {
  id: string;
  kind: ImportWarningKind;
  message: string;
  sectionId?: string;
  blockId?: string;
  canMergeUp?: boolean;
};

export type ParseResumeResult = {
  resume: Resume;
  warnings: ImportWarning[];
};

export type SectionHeadingContext = {
  inEntrySection?: boolean;
  nextNonEmptyLines?: string[];
};

function looksLikeRoleLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 70 || trimmed.endsWith(".")) return false;
  if (BULLET_PREFIX_REGEX.test(trimmed)) return false;
  if (parseDateRange(trimmed, true)) return false;
  if (trimmed.endsWith(":") && trimmed.length <= 60) return false;
  if (isLikelyLabeledLine(trimmed)) return false;
  if (/^[a-z(]/.test(trimmed)) return false;
  const key = normalizeHeadingKey(trimmed);
  if (key in KNOWN_SECTION_TITLES) return false;
  return true;
}

function looksLikeDescriptionLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (BULLET_PREFIX_REGEX.test(trimmed)) return true;
  const key = normalizeHeadingKey(trimmed);
  if (key in KNOWN_SECTION_TITLES) return false;
  if (isLikelyLabeledLine(trimmed)) return false;
  return /[.!?]$/.test(trimmed) || trimmed.length > 45 || trimmed.split(/\s+/).length >= 6;
}

/**
 * Determine whether a line is a CV section heading, returning the canonical or original title.
 */
export function detectSectionHeading(
  line: string,
  lineIndex: number,
  context?: SectionHeadingContext
): string | null {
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
    !/[.!?;]/.test(stripped) &&
    !parseDateRange(stripped) &&
    !LABELED_LINE_REGEX.test(trimmed)
  ) {
    const isKnownCanonical = getCanonicalSection(stripped) !== null;
    if (!isKnownCanonical && context?.inEntrySection) {
      // Inside an entry section, an ALL-CAPS event/project title followed by a role + description
      // is an undated entry, not a new section heading.
      const next1 = context.nextNonEmptyLines?.[0];
      const next2 = context.nextNonEmptyLines?.[1];
      if (next1 && next2 && looksLikeRoleLine(next1) && looksLikeDescriptionLine(next2)) {
        return null;
      }
      if (/\b(?:19|20)\d{2}$/.test(stripped)) {
        return null;
      }
    }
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
  return /\b(indonesia|jakarta|surabaya|bandung|yogyakarta|jogja|semarang|medan|bali|malang|bekasi|tangerang|depok|bogor|makassar|palembang|balikpapan|batam|solo|surakarta|denpasar|cirebon|karawang|gresik|sidoarjo|singapore|remote)\b/i.test(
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

function splitTitleAndOrgRaw(rawTitle: string): { title: string; organization?: string } {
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

const SUSPICIOUS_DATE_REGEX =
  /\b(?:(?:1[3-9]|[2-9]\d|00)\/\d{4}|(?:19|20)(?:\d[OlIS]|[OlIS]\d|[OlIS]{2})|(?:jan|feb|mar|apr|may|mei|jun|jul|agu|ags|sep|sept|oct|okt|nov|dec|des)[a-z.]*\s+[0-9OlIS]{4}\s*[-–—]\s*(?:\?+|\d{0,3}[a-z]*))/i;

function findNextNonEmpty(
  lines: string[],
  fromIndex: number
): { index: number; text: string } | null {
  for (let idx = fromIndex; idx < lines.length; idx++) {
    const text = lines[idx].trim();
    if (text) return { index: idx, text };
  }
  return null;
}

function isUndatedEntryStart(
  lines: string[],
  index: number
): { titleLine: string; roleIndex: number; roleLine: string } | null {
  const line = lines[index].trim();
  if (!line || line.length > 90 || line.endsWith(".")) return null;
  if (BULLET_PREFIX_REGEX.test(line)) return null;
  if (parseDateRange(line, true)) return null;
  if (line.endsWith(":") && line.length <= 60) return null;
  if (isLikelyLabeledLine(line)) return null;
  if (/^[a-z(]/.test(line)) return null;

  const next1 = findNextNonEmpty(lines, index + 1);
  if (!next1 || next1.index - index > 2) return null;
  if (!looksLikeRoleLine(next1.text)) return null;

  const next2 = findNextNonEmpty(lines, next1.index + 1);
  if (!next2 || next2.index - next1.index > 2) return null;
  if (!looksLikeDescriptionLine(next2.text)) return null;

  return {
    titleLine: line,
    roleIndex: next1.index,
    roleLine: next1.text,
  };
}

type ParseSectionBlocksResult = {
  blocks: Block[];
  ambiguousBlockIds: Set<string>;
  hasAmbiguousDate: boolean;
};

const ORG_CONNECTORS = new Set(["of", "and", "&", "dan", "di", "for", "the", "by", "-"]);
const PROJECT_TITLE_CONNECTORS = new Set([
  "of",
  "and",
  "&",
  "dan",
  "di",
  "for",
  "the",
  "by",
  "in",
  "on",
  "to",
  "with",
  "using",
  "via",
  "based",
  "a",
  "an",
  "pada",
  "untuk",
  "dengan",
  "-",
]);
const ACTION_VERB_PREFIX_REGEX =
  /^(developed|designed|implemented|built|created|led|managed|executed|analyzed|analysed|engineered|integrated|established|collaborated|aligned|coordinated|governed|supported|contributed|served|produced|researched|architected|merancang|membangun|mengembangkan|mengelola|membuat)\b/i;

/** Split trailing "(Location)" from an organization string when the parenthetical looks like a location. */
function extractOrgAndLocation(rawOrg: string): { organization: string; location?: string } {
  const trimmed = rawOrg.trim();
  const match = /^(.+?)\s*\(([^()]+)\)\s*$/.exec(trimmed);
  if (match) {
    const orgPart = match[1].trim();
    const parenPart = match[2].trim();
    if (orgPart && looksLikeLocation(parenPart)) {
      return { organization: orgPart, location: parenPart };
    }
  }
  return { organization: trimmed };
}

function looksLikeProjectTitle(line: string): boolean {
  const t = line.trim();
  if (!t || t.length > 120 || /[.;:!?]$/.test(t)) return false;
  if (BULLET_PREFIX_REGEX.test(t)) return false;
  if (parseDateRange(t, true)) return false;
  if (isLikelyLabeledLine(t)) return false;
  if (/^[a-z(]/.test(t)) return false;
  if (ACTION_VERB_PREFIX_REGEX.test(t)) return false;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 16) return false;
  const key = normalizeHeadingKey(t);
  if (key in KNOWN_SECTION_TITLES) return false;
  return words.every(
    (w) => /^[A-Z0-9(&]/.test(w) || PROJECT_TITLE_CONNECTORS.has(w.toLowerCase())
  );
}

const TRAILING_LINKS_REGEX =
  /\s+((?:(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?)(?:\s*\|\s*(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?)*)$/i;
const ROLE_WORD_REGEX =
  /\b(?:founder|developer|engineer|manager|intern|designer|analyst|lead|staff|consultant|director|officer|administrator|specialist|assistant|coordinator)\b/i;

/** "Judul proyek   domain.tld | github.com/x/y" -> judul + tautan (tautan ditaruh di subtitle). */
function splitTrailingLinks(line: string): { head: string; links: string } | null {
  const m = TRAILING_LINKS_REGEX.exec(line.trim());
  if (!m) return null;
  const head = line.trim().slice(0, m.index).replace(/[\s|,;–—-]+$/, "").trim();
  if (!head || head.length > 120 || head.split(/\s+/).length < 2) return null;
  return { head, links: m[1].trim() };
}

function looksLikeRole(text: string): boolean {
  return ROLE_WORD_REGEX.test(text);
}

/** "Studio Pixel, Founder & Developer": bila bagian kanan jelas peran dan kiri bukan, tukar. */
function splitTitleAndOrg(rawTitle: string): { title: string; organization?: string } {
  const r = splitTitleAndOrgRaw(rawTitle);
  if (r.organization && looksLikeRole(r.organization) && !looksLikeRole(r.title)) {
    return { title: r.organization, organization: r.title };
  }
  return r;
}

function isUndatedProjectStart(lines: string[], index: number, allowLabeledNext = false): string | null {
  const line = lines[index].trim();
  if (!looksLikeProjectTitle(line)) return null;

  const next1 = findNextNonEmpty(lines, index + 1);
  if (!next1 || next1.index - index > 2) return null;
  if (looksLikeProjectTitle(next1.text)) return null;
  // baris bertanggal berikutnya = baris peran milik baris perusahaan ini, bukan deskripsi
  if (parseDateRange(next1.text, true)) return null;
  const labeledOk = allowLabeledNext && Boolean(isLikelyLabeledLine(next1.text));
  if (!BULLET_PREFIX_REGEX.test(next1.text) && !looksLikeDescriptionLine(next1.text) && !labeledOk) {
    return null;
  }

  return line;
}

/** Title-case, short, no sentence end: e.g. "PT Bank Nusantara Raya (Central Jakarta)". */
function looksLikeOrgLine(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 80 || /[.;:!?,]$/.test(t)) return false;
  return t.split(/\s+/).every((w) => /^[A-Z0-9(&]/.test(w) || ORG_CONNECTORS.has(w.toLowerCase()));
}

function parseSectionBlocks(
  lines: string[],
  canonicalKind: CanonicalSectionKind | null = null
): ParseSectionBlocksResult {
  const blocks: Block[] = [];
  const ambiguousBlockIds = new Set<string>();
  let hasAmbiguousDate = false;
  let currentEntry: EntryBlock | null = null;
  let expectingSubtitle = false;

  const hasDatedEntry = lines.some((l) => Boolean(parseDateRange(l.trim(), true)));
  const allowUndatedEntries =
    hasDatedEntry || (canonicalKind !== null && UNDATED_ENTRY_SECTION_KINDS.has(canonicalKind));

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

  // Many CVs put the company on its own line above the "Role ... date" line; reclaim it as the organization.
  const takeOrgLine = (): string | undefined => {
    const lastBullet = currentEntry?.bullets[currentEntry.bullets.length - 1];
    if (currentEntry && lastBullet && looksLikeOrgLine(lastBullet.text)) {
      currentEntry.bullets.pop();
      return lastBullet.text.trim();
    }
    const prev = blocks[blocks.length - 1];
    if (prev && prev.type === "paragraph" && looksLikeOrgLine(prev.text)) {
      blocks.pop();
      return prev.text.trim();
    }
    return undefined;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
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
      const isPartialDate =
        !trailingDate.start || (!trailingDate.end && !trailingDate.current);

      if (!leftText) {
        // Standalone date range: attach to previous paragraph/subheading if present
        const prev = blocks[blocks.length - 1];
        if (prev && (prev.type === "paragraph" || prev.type === "subheading")) {
          blocks.pop();
          const { title, organization } = splitTitleAndOrg(prev.text);
          const parsedOrg = organization ? extractOrgAndLocation(organization) : undefined;
          const entry: EntryBlock = {
            id: createId("blk"),
            type: "entry",
            title,
            ...(parsedOrg?.organization ? { organization: parsedOrg.organization } : {}),
            ...(parsedOrg?.location ? { location: parsedOrg.location } : {}),
            start: trailingDate.start ?? "",
            end: trailingDate.end ?? "",
            current: trailingDate.current,
            bullets: [],
          };
          if (isPartialDate) {
            ambiguousBlockIds.add(entry.id);
            hasAmbiguousDate = true;
          }
          blocks.push(entry);
          currentEntry = entry;
          expectingSubtitle = true;
          continue;
        }
      } else {
        const reclaimedOrg = takeOrgLine();
        let title: string;
        let rawOrg: string | undefined;
        if (reclaimedOrg) {
          title = leftText;
          rawOrg = reclaimedOrg;
        } else {
          const split = splitTitleAndOrg(leftText);
          title = split.title;
          rawOrg = split.organization;
        }
        const parsedOrg = rawOrg ? extractOrgAndLocation(rawOrg) : undefined;
        const entry: EntryBlock = {
          id: createId("blk"),
          type: "entry",
          title,
          ...(parsedOrg?.organization ? { organization: parsedOrg.organization } : {}),
          ...(parsedOrg?.location ? { location: parsedOrg.location } : {}),
          start: trailingDate.start ?? "",
          end: trailingDate.end ?? "",
          current: trailingDate.current,
          bullets: [],
        };
        if (isPartialDate) {
          ambiguousBlockIds.add(entry.id);
          hasAmbiguousDate = true;
        }
        blocks.push(entry);
        currentEntry = entry;
        expectingSubtitle = true;
        continue;
      }
    } else if (SUSPICIOUS_DATE_REGEX.test(line)) {
      hasAmbiguousDate = true;
      if (currentEntry) {
        ambiguousBlockIds.add(currentEntry.id);
      }
    }

    // 2b. Proyek: "Judul   domain.tld | github.com/..." diikuti bullet/deskripsi adalah entri baru; tautan jadi subtitle.
    if (canonicalKind === "projects") {
      const linked = splitTrailingLinks(line);
      const nextLine = linked ? findNextNonEmpty(lines, i + 1) : null;
      if (linked && nextLine && (BULLET_PREFIX_REGEX.test(nextLine.text) || looksLikeDescriptionLine(nextLine.text))) {
        const entry: EntryBlock = {
          id: createId("blk"),
          type: "entry",
          title: linked.head,
          subtitle: linked.links,
          start: "",
          end: "",
          current: false,
          bullets: [],
        };
        blocks.push(entry);
        currentEntry = entry;
        expectingSubtitle = false;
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
      // Baris pertama "PT X (Kota)  tanggal", baris kedua peran: perusahaan jadi organization, peran jadi title.
      if (!currentEntry.organization && !currentEntry.subtitle && line.length <= 90 && !/[.;:!?]$/.test(line)) {
        const headerAsOrg = extractOrgAndLocation(currentEntry.title);
        const headerIsCompany =
          Boolean(headerAsOrg.location) || /^(?:PT|CV|UD|PD|Perum|Yayasan)\s+/i.test(currentEntry.title);
        if (headerIsCompany && !looksLikeRole(currentEntry.title) && (looksLikeRole(line) || !looksLikeLocation(line))) {
          currentEntry.organization = headerAsOrg.organization;
          if (headerAsOrg.location) currentEntry.location = headerAsOrg.location;
          currentEntry.title = line;
          continue;
        }
      }
      if (!currentEntry.organization) {
        const parsedOrg = extractOrgAndLocation(line);
        const hasCompanyPrefix = /^(?:PT|CV|UD|PD|Perum|Yayasan)\s+/i.test(line);
        if (parsedOrg.location || (hasCompanyPrefix && looksLikeOrgLine(line))) {
          currentEntry.organization = parsedOrg.organization;
          if (parsedOrg.location && !currentEntry.location) {
            currentEntry.location = parsedOrg.location;
          }
          continue;
        }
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
    // Entri pengalaman tanpa tanggal yang baru dibuka: "Label: isi" di bawahnya adalah deskripsinya, bukan baris label.
    if (labeled && canonicalKind === "experience" && currentEntry && !currentEntry.start && currentEntry.bullets.length === 0) {
      currentEntry.bullets.push({ id: createId("bul"), text: line });
      continue;
    }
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

    // 5b. Undated entry pattern (title + role + sentence/bullet lines)
    if (allowUndatedEntries) {
      const undated = isUndatedEntryStart(lines, i);
      if (undated) {
        const { title, organization } = splitTitleAndOrg(undated.titleLine);
        const parsedOrg = organization ? extractOrgAndLocation(organization) : undefined;
        const entry: EntryBlock = {
          id: createId("blk"),
          type: "entry",
          title,
          ...(parsedOrg?.organization ? { organization: parsedOrg.organization } : {}),
          ...(parsedOrg?.location ? { location: parsedOrg.location } : {}),
          subtitle: undated.roleLine,
          start: "",
          end: "",
          current: false,
          bullets: [],
        };
        blocks.push(entry);
        currentEntry = entry;
        expectingSubtitle = false;
        i = undated.roleIndex;
        continue;
      }
    }

    // 5c. Undated project entry (title + description/bullet without a separate role line)
    // Di pengalaman kerja, entri tanpa tanggal hanya dikenali setelah bullet yang sudah selesai (berakhir tanda baca).
    const lastDone = currentEntry?.bullets[currentEntry.bullets.length - 1];
    const afterFinishedBullet = canonicalKind === "experience" && Boolean(lastDone && /[.!?]$/.test(lastDone.text));
    if (canonicalKind === "projects" || afterFinishedBullet) {
      const projectTitle = isUndatedProjectStart(lines, i, afterFinishedBullet);
      if (projectTitle) {
        const entry: EntryBlock = {
          id: createId("blk"),
          type: "entry",
          title: projectTitle,
          start: "",
          end: "",
          current: false,
          bullets: [],
        };
        blocks.push(entry);
        currentEntry = entry;
        expectingSubtitle = false;
        continue;
      }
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

    // 6b. Wrapped continuation of an incomplete labeledLine (e.g. trailing comma or unclosed quote)
    const lastBlock = blocks[blocks.length - 1];
    if (lastBlock && lastBlock.type === "labeledLine") {
      const val = lastBlock.value;
      const hasTrailingSep = /[,(\-–—]$/.test(val);
      const unclosedCurlyQuote = (val.match(/“/g)?.length ?? 0) > (val.match(/”/g)?.length ?? 0);
      const unclosedStraightQuote = (val.match(/"/g)?.length ?? 0) % 2 === 1;
      if (hasTrailingSep || unclosedCurlyQuote || unclosedStraightQuote) {
        lastBlock.value = `${val} ${line}`.trim();
        continue;
      }
    }

    // 6c. Fallback to paragraph (do not invent structure)
    currentEntry = null;
    expectingSubtitle = false;
    appendParagraph(line);
  }

  return { blocks, ambiguousBlockIds, hasAmbiguousDate };
}

function detectLocale(text: string): "en" | "id" {
  const idSignals =
    /\b(pengalaman|pendidikan|keahlian|organisasi|sertifikasi|prestasi|sekarang|saat ini|agu|okt|des)\b/i;
  return idSignals.test(text) ? "id" : "en";
}

function collectNextNonEmptyLines(lines: string[], startIndex: number, count: number): string[] {
  const result: string[] = [];
  for (let i = startIndex; i < lines.length && result.length < count; i++) {
    const trimmed = lines[i].trim();
    if (trimmed) {
      result.push(trimmed);
    }
  }
  return result;
}

export type ParseResumeOptions = {
  resumeName?: string;
  fromOcr?: boolean;
};

/**
 * Heuristically parse extracted CV plain text into a valid Cobi Resume object
 * along with review warnings (without mutating the Resume schema).
 */
export function parseResumeTextWithWarnings(
  rawText: string,
  options: ParseResumeOptions = {}
): ParseResumeResult {
  const lines = rawText.replace(/\r\n?/g, "\n").split("\n");

  const headerLines: string[] = [];
  const rawSections: Array<{ title: string; lines: string[]; canonicalKind: CanonicalSectionKind | null }> = [];
  let activeSection: { title: string; lines: string[]; canonicalKind: CanonicalSectionKind | null } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    const activeInEntrySection = activeSection
      ? (activeSection.canonicalKind !== null &&
          ENTRY_SECTION_KINDS.has(activeSection.canonicalKind)) ||
        activeSection.lines.some((l) => Boolean(parseDateRange(l, true)))
      : false;

    const heading = detectSectionHeading(trimmed, i, {
      inEntrySection: activeInEntrySection,
      nextNonEmptyLines: collectNextNonEmptyLines(lines, i + 1, 2),
    });

    if (heading) {
      activeSection = {
        title: heading,
        lines: [],
        canonicalKind: getCanonicalSection(heading),
      };
      rawSections.push(activeSection);
      continue;
    }

    if (activeSection) {
      activeSection.lines.push(trimmed);
    } else {
      headerLines.push(trimmed);
    }
  }

  // Long or sentence-like lines right after the contact block are a summary, not header data.
  const firstNonEmpty = headerLines.findIndex((l) => l.trim());
  const looksLikeContact = (l: string) =>
    /@|\+?\d[\d\s().-]{7,}\d|\b[\w-]+\.(com|id|io|dev|net|org|co|me)\b|https?:\/\//i.test(l);
  const preambleStart = headerLines.findIndex(
    (l, idx) =>
      idx > firstNonEmpty && !looksLikeContact(l) && (l.length > 90 || /[.!?]$/.test(l))
  );
  if (firstNonEmpty >= 0 && preambleStart > 0) {
    const preamble = headerLines.splice(preambleStart);
    if (preamble.some((l) => l.trim())) {
      rawSections.unshift({
        title: "Summary",
        lines: preamble,
        canonicalKind: getCanonicalSection("Summary"),
      });
    }
  }

  const header = parseHeaderLines(headerLines);
  const warnings: ImportWarning[] = [];

  if (options.fromOcr) {
    warnings.push({
      id: createId("warn"),
      kind: "from_ocr",
      message: "Hasil ekstraksi OCR — periksa angka, tanggal, dan ejaan.",
    });
  }

  const parsedSections = rawSections
    .map((sec) => {
      const result = parseSectionBlocks(sec.lines, sec.canonicalKind);
      return {
        section: {
          id: createId("sec"),
          title: sec.title,
          visible: true,
          blocks: result.blocks,
        } satisfies Section,
        canonicalKind: sec.canonicalKind,
        ambiguousBlockIds: result.ambiguousBlockIds,
        hasAmbiguousDate: result.hasAmbiguousDate,
      };
    })
    .filter((item) => item.section.blocks.length > 0);

  if (parsedSections.length === 0 && rawText.trim().length > 0) {
    const fallbackLines = headerLines.slice(1).filter(Boolean);
    if (fallbackLines.length > 0) {
      const result = parseSectionBlocks(fallbackLines, null);
      parsedSections.push({
        section: {
          id: createId("sec"),
          title: "Imported Content",
          visible: true,
          blocks: result.blocks,
        },
        canonicalKind: null,
        ambiguousBlockIds: result.ambiguousBlockIds,
        hasAmbiguousDate: result.hasAmbiguousDate,
      });
    }
  }

  const sections: Section[] = parsedSections.map((item) => item.section);

  parsedSections.forEach((item, secIndex) => {
    const { section, canonicalKind, ambiguousBlockIds, hasAmbiguousDate } = item;
    const isEntrySection =
      (canonicalKind !== null && ENTRY_SECTION_KINDS.has(canonicalKind)) ||
      section.blocks.some((b) => b.type === "entry");

    if (canonicalKind === null) {
      warnings.push({
        id: createId("warn"),
        kind: "unknown_section",
        message: "Judul section tidak dikenali",
        sectionId: section.id,
        canMergeUp: secIndex > 0,
      });
    }

    if (hasAmbiguousDate && ambiguousBlockIds.size === 0) {
      warnings.push({
        id: createId("warn"),
        kind: "ambiguous_date",
        message: "Ada format tanggal yang ambigu atau gagal diparse",
        sectionId: section.id,
      });
    }

    for (const block of section.blocks) {
      if (block.type === "entry") {
        if (!block.start && !block.end && !block.current) {
          warnings.push({
            id: createId("warn"),
            kind: "undated_entry",
            message: "Entri tanpa tanggal",
            sectionId: section.id,
            blockId: block.id,
          });
        }
        if (block.bullets.length === 0) {
          warnings.push({
            id: createId("warn"),
            kind: "empty_bullets",
            message: "Entri tanpa bullet/deskripsi",
            sectionId: section.id,
            blockId: block.id,
          });
        }
        if (ambiguousBlockIds.has(block.id)) {
          warnings.push({
            id: createId("warn"),
            kind: "ambiguous_date",
            message: "Tanggal ambigu atau gagal diparse",
            sectionId: section.id,
            blockId: block.id,
          });
        }
      } else if (block.type === "paragraph" && isEntrySection) {
        warnings.push({
          id: createId("warn"),
          kind: "paragraph_in_entry_section",
          message: "Baris jatuh ke paragraf di section entri",
          sectionId: section.id,
          blockId: block.id,
        });
      }
    }
  });

  const candidate: Resume = {
    schemaVersion: 1,
    id: createId("res"),
    name: options.resumeName?.trim() || header.fullName || "CV Impor",
    updatedAt: new Date().toISOString(),
    header,
    style: {
      ...DEFAULT_STYLE,
      locale: detectLocale(rawText),
    },
    sections,
  };

  return {
    resume: parseResume(candidate),
    warnings,
  };
}

/**
 * Heuristically parse extracted CV plain text into a valid Cobi Resume object.
 * Guarantees the returned object passes `parseResume`.
 */
export function parseResumeText(rawText: string, resumeName?: string): Resume {
  return parseResumeTextWithWarnings(rawText, { resumeName }).resume;
}

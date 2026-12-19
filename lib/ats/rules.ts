import type { Resume } from "@/lib/schema/resume";

export type AtsSeverity = "error" | "warn" | "info";

export type AtsIssue = {
  id: string;
  severity: AtsSeverity;
  message: string;
  suggestion?: string;
  /** DOM id of the field/section to focus, if any */
  target?: string;
};

const SAFE_FONTS = new Set(["carlito", "arimo", "tinos", "caladea", "gelasio", "inter", "source-sans", "eb-garamond"]);

// Section names ATS parsers reliably recognise, with common non-standard variants mapped to them.
const STANDARD_SECTIONS: Record<string, string> = {
  "work experience": "Work Experience",
  experience: "Work Experience",
  "professional experience": "Work Experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  summary: "Summary",
  certifications: "Certifications",
  "skills, achievements & other experience": "Skills",
};
const SECTION_SUGGESTIONS: Record<string, string> = {
  "my journey": "Work Experience",
  "where i worked": "Work Experience",
  "pengalaman kerja": "Work Experience",
  pengalaman: "Work Experience",
  pendidikan: "Education",
  keahlian: "Skills",
  keterampilan: "Skills",
  proyek: "Projects",
  ringkasan: "Summary",
  "about me": "Summary",
  "tentang saya": "Summary",
};

const RISKY_CHARS = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2190}-\u{21FF}\u{25A0}-\u{25FF}★☆✓✔✗✘❖●■▪►]/u;
const MONTH_FORMAT = /^[A-Za-z]{3,9}\.? \d{4}$/;
const NUMERIC_FORMAT = /^\d{1,2}\/\d{4}$/;
const YEAR_ONLY = /^\d{4}$/;

function dateKind(s: string): "month" | "numeric" | "year" | "other" {
  const v = s.trim();
  if (MONTH_FORMAT.test(v)) return "month";
  if (NUMERIC_FORMAT.test(v)) return "numeric";
  if (YEAR_ONLY.test(v)) return "year";
  return "other";
}

export function runAtsChecks(resume: Resume, ctx: { pageCount?: number } = {}): AtsIssue[] {
  const issues: AtsIssue[] = [];
  const { header, style } = resume;

  if (!header.email?.trim()) {
    issues.push({ id: "email-missing", severity: "error", message: "Email belum diisi.", suggestion: "ATS dan recruiter butuh email untuk menghubungi kamu.", target: "cv-email" });
  }
  if (!header.phone?.trim()) {
    issues.push({ id: "phone-missing", severity: "warn", message: "Nomor telepon belum diisi.", target: "cv-phone" });
  }
  if (!header.fullName.trim()) {
    issues.push({ id: "name-missing", severity: "error", message: "Nama lengkap belum diisi.", target: "cv-fullname" });
  }

  if (!SAFE_FONTS.has(style.font)) {
    issues.push({ id: "font-unsafe", severity: "warn", message: "Font tidak ada di daftar aman ATS.", suggestion: "Pakai Calibri (Carlito), Arial (Arimo), atau Times (Tinos)." });
  }
  if (style.bodySize < 10) {
    issues.push({ id: "body-small", severity: "info", message: `Ukuran font isi ${style.bodySize}pt terlalu kecil; sebaiknya 10–12pt.` });
  }

  if (ctx.pageCount && ctx.pageCount > 2) {
    issues.push({ id: "pages", severity: "warn", message: `CV ${ctx.pageCount} halaman.`, suggestion: "Idealnya 1–2 halaman." });
  }

  const kinds = new Set<string>();
  for (const section of resume.sections) {
    if (!section.visible) continue;
    const key = section.title.trim().toLowerCase();
    if (!STANDARD_SECTIONS[key] && key) {
      const suggested = SECTION_SUGGESTIONS[key];
      issues.push({
        id: `section-${section.id}`,
        severity: "info",
        message: `Judul section "${section.title}" tidak standar untuk ATS.`,
        suggestion: suggested ? `Pertimbangkan "${suggested}".` : "Pakai judul standar seperti Work Experience, Education, Skills, Projects.",
        target: `section-${section.id}`,
      });
    }

    let bulletsTooLong = 0;
    for (const block of section.blocks) {
      if (block.type === "entry") {
        if (!block.start?.trim() && !block.end?.trim() && !block.current) {
          issues.push({ id: `nodate-${block.id}`, severity: "info", message: `"${block.title || "Entri tanpa judul"}" belum punya tanggal.`, suggestion: "ATS memakai tanggal untuk menghitung lama pengalaman.", target: `section-${section.id}` });
        }
        for (const d of [block.start, block.end]) if (d?.trim()) kinds.add(dateKind(d));
        for (const b of block.bullets) {
          if (b.text.length > 220) bulletsTooLong++;
          if (RISKY_CHARS.test(b.text)) {
            issues.push({ id: `risky-${b.id}`, severity: "warn", message: "Ada emoji/simbol dekoratif di bullet.", suggestion: "Hapus; bisa terbaca sebagai karakter rusak oleh ATS.", target: `section-${section.id}` });
          }
        }
      } else if (block.type === "bullet" && block.text.length > 220) {
        bulletsTooLong++;
      }
      const text = "text" in block ? block.text : block.type === "labeledLine" ? block.value : "";
      if (block.type !== "entry" && text && RISKY_CHARS.test(text)) {
        issues.push({ id: `risky-${block.id}`, severity: "warn", message: "Ada emoji/simbol dekoratif di teks.", suggestion: "Hapus agar terbaca aman oleh ATS.", target: `section-${section.id}` });
      }
    }
    if (bulletsTooLong > 0) {
      issues.push({ id: `long-${section.id}`, severity: "info", message: `${bulletsTooLong} bullet di "${section.title}" lebih dari ±2 baris.`, suggestion: "Pangkas jadi 1–2 baris per bullet.", target: `section-${section.id}` });
    }
  }

  if (kinds.size > 1) {
    issues.push({ id: "date-mixed", severity: "warn", message: "Format tanggal tidak konsisten antar entri.", suggestion: 'Samakan, mis. semua "Jan 2025".' });
  }

  return issues;
}

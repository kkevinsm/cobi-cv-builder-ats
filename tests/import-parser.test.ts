import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { parseResume } from "@/lib/schema/resume";
import {
  getCanonicalSection,
  normalizeSingleDate,
  parseDateRange,
  parseResumeText,
  parseResumeTextWithWarnings,
} from "@/lib/import/heuristic-parser";

function readImportFixture(filename: string): string {
  return fs.readFileSync(
    path.join(process.cwd(), "fixtures", "import", filename),
    "utf8"
  );
}

describe("Date parsing", () => {
  it("normalizes EN and ID month formats and numeric dates", () => {
    expect(normalizeSingleDate("Sep 2026")).toBe("2026-09");
    expect(normalizeSingleDate("Agu 2023")).toBe("2023-08");
    expect(normalizeSingleDate("08/2023")).toBe("2023-08");
    expect(normalizeSingleDate("2022")).toBe("2022");
  });

  it("parses EN and ID date ranges including Present and Sekarang", () => {
    expect(parseDateRange("Sep 2026 - Present")).toMatchObject({
      start: "2026-09",
      end: "",
      current: true,
    });
    expect(parseDateRange("08/2023 - 11/2023")).toMatchObject({
      start: "2023-08",
      end: "2023-11",
      current: false,
    });
    expect(parseDateRange("Agu 2023 - Nov 2023")).toMatchObject({
      start: "2023-08",
      end: "2023-11",
      current: false,
    });
    expect(parseDateRange("2022-2026")).toMatchObject({
      start: "2022",
      end: "2026",
      current: false,
    });
    expect(parseDateRange("Jan 2024 - Sekarang")).toMatchObject({
      start: "2024-01",
      end: "",
      current: true,
    });
  });
});

describe("Heuristic CV parser", () => {
  it("parses English CV fixture with header, entries, dates, and bullets", () => {
    const raw = readImportFixture("cv-en.txt");
    const resume = parseResume(parseResumeText(raw, "cv-en"));

    expect(resume.header.fullName).toBe("Alexandra Putri");
    expect(resume.header.headline).toBe("Product Engineer");
    expect(resume.header.email).toBe("alexandra.putri@example.com");
    expect(resume.header.phone).toBe("+62 811-2233-4455");
    expect(resume.header.location).toBe("Jakarta, Indonesia");
    expect(resume.header.links.map((l) => l.url)).toEqual(
      expect.arrayContaining(["linkedin.com/in/alexandra-putri", "github.com/alexputri"])
    );

    expect(resume.sections.map((s) => s.title)).toEqual([
      "Summary",
      "Work Experience",
      "Education",
      "Skills",
    ]);

    const exp = resume.sections[1];
    expect(exp.blocks).toHaveLength(2);
    expect(exp.blocks[0]).toMatchObject({
      type: "entry",
      title: "Senior Frontend Engineer",
      organization: "PT Sinar Digital",
      start: "2026-09",
      current: true,
      subtitle: "Platform Team",
      location: "Jakarta, Indonesia",
    });
    if (exp.blocks[0].type === "entry") {
      expect(exp.blocks[0].bullets).toHaveLength(2);
    }

    expect(exp.blocks[1]).toMatchObject({
      type: "entry",
      title: "Software Engineer Intern",
      organization: "Karya Cloud",
      start: "2023-08",
      end: "2023-11",
      current: false,
    });

    const edu = resume.sections[2];
    expect(edu.blocks[0]).toMatchObject({
      type: "entry",
      title: "B.Sc. in Computer Science",
      organization: "Universitas Indonesia",
      start: "2022",
      end: "2026",
      subtitle: "GPA: 3.88 / 4.00",
    });
  });

  it("parses Indonesian CV fixture with ID headings and dates", () => {
    const raw = readImportFixture("cv-id.txt");
    const resume = parseResume(parseResumeText(raw));

    expect(resume.style.locale).toBe("id");
    expect(resume.header.fullName).toBe("Budi Santoso");
    expect(resume.header.email).toBe("budi.santoso@example.id");
    expect(resume.header.phone).toBe("0812-3456-7890");
    expect(resume.header.location).toBe("Surabaya, Indonesia");

    expect(resume.sections.map((s) => s.title)).toEqual([
      "Profil",
      "Pengalaman Kerja",
      "Pendidikan",
      "Organisasi",
      "Keahlian",
    ]);

    const exp = resume.sections[1];
    expect(exp.blocks[0]).toMatchObject({
      type: "entry",
      title: "Backend Engineer",
      organization: "PT Nusantara Data",
      start: "2024-01",
      current: true,
    });
    expect(exp.blocks[1]).toMatchObject({
      type: "entry",
      title: "Asisten Laboratorium",
      organization: "Lab Jaringan Komputer",
      start: "2023-08",
      end: "2023-11",
      current: false,
    });
  });

  it("parses v13 labeledLine format preserving subheadings and bulleted flags", () => {
    const raw = readImportFixture("cv-v13-labeled.txt");
    const resume = parseResume(parseResumeText(raw));

    expect(resume.sections).toHaveLength(1);
    const blocks = resume.sections[0].blocks;

    expect(blocks[0]).toMatchObject({
      type: "subheading",
      text: "Hard Skills/Technical:",
    });
    expect(blocks[1]).toMatchObject({
      type: "labeledLine",
      label: "Programming Languages",
      bulleted: true,
    });
    expect(blocks[4]).toMatchObject({
      type: "labeledLine",
      label: "Soft Skills",
      bulleted: false,
    });
    expect(blocks[6]).toMatchObject({
      type: "labeledLine",
      label: "Achievement",
      bulleted: false,
    });
  });

  it("preserves unknown sections as custom sections and generates unique IDs", () => {
    const raw = readImportFixture("cv-unknown-sections.txt");
    const resume = parseResume(parseResumeText(raw));

    expect(resume.header.fullName).toBe("Raka Pratama");
    expect(resume.header.email).toBe("raka.pratama@example.com");
    expect(resume.header.location).toBe("Bandung, Indonesia");

    expect(resume.sections.map((s) => s.title)).toEqual([
      "PUBLIC SPEAKING",
      "COMMUNITY MENTORSHIP",
      "HOBBIES & INTERESTS",
    ]);

    expect(resume.sections[0].blocks[0]).toMatchObject({ type: "bullet" });
    expect(resume.sections[1].blocks[0]).toMatchObject({ type: "paragraph" });

    // Ensure all generated IDs are unique
    const ids = new Set<string>([resume.id]);
    for (const sec of resume.sections) {
      expect(ids.has(sec.id)).toBe(false);
      ids.add(sec.id);
      for (const blk of sec.blocks) {
        expect(ids.has(blk.id)).toBe(false);
        ids.add(blk.id);
        if (blk.type === "entry") {
          for (const bul of blk.bullets) {
            expect(ids.has(bul.id)).toBe(false);
            ids.add(bul.id);
          }
        }
      }
    }
  });

  it("maps slash-separated and variant headings to canonical section kinds", () => {
    expect(getCanonicalSection("COMMITTEE/VOLUNTEER EXPERIENCE")).toBe("organisations");
    expect(getCanonicalSection("EDUCATION LEVEL")).toBe("education");
    expect(getCanonicalSection("ORGANISATION EXPERIENCES")).toBe("organisations");
    expect(getCanonicalSection("RESEARCH PROJECT")).toBe("projects");
    expect(getCanonicalSection("PUBLIC SPEAKING")).toBeNull();
  });

  it("parses undated entries in volunteer/project sections without splitting ALL-CAPS events", () => {
    const raw = readImportFixture("cv-undated-entries.txt");
    const { resume, warnings } = parseResumeTextWithWarnings(raw, {
      resumeName: "cv-undated",
    });

    expect(resume.header.fullName).toBe("Nadia Kusuma");
    expect(resume.sections.map((s) => s.title)).toEqual([
      "EDUCATION LEVEL",
      "COMMITTEE/VOLUNTEER EXPERIENCE",
      "RESEARCH PROJECT",
    ]);

    const committee = resume.sections[1];
    expect(committee.blocks).toHaveLength(3);
    expect(committee.blocks[0]).toMatchObject({
      type: "entry",
      title: "Future Energy Summit 2024 (FUTUREST) by SRE ITS",
      subtitle: "Manager of Media Production Division",
      start: "",
      end: "",
      current: false,
    });
    if (committee.blocks[0].type === "entry") {
      expect(committee.blocks[0].bullets).toHaveLength(1);
      expect(committee.blocks[0].bullets[0].text).toContain("successfully attended by 1500+ participants.");
    }

    expect(committee.blocks[1]).toMatchObject({
      type: "entry",
      title: "INI LHO ITS! 2024",
      subtitle: "Staff of Media Production Division",
    });
    expect(committee.blocks[2]).toMatchObject({
      type: "entry",
      title: "GERIGI ITS 2024",
      subtitle: "Staff of Creative Documentation Division",
    });

    const project = resume.sections[2];
    expect(project.blocks).toHaveLength(1);
    expect(project.blocks[0]).toMatchObject({
      type: "entry",
      title: "Autonomous Drone Navigation",
      subtitle: "Lead Computer Vision Researcher",
    });

    // Undated entries must produce undated_entry warnings, and none of the 3 sections are unknown
    expect(warnings.some((w) => w.kind === "undated_entry")).toBe(true);
    expect(warnings.some((w) => w.kind === "unknown_section")).toBe(false);
  });

  it("emits review warnings for OCR, unknown sections, empty bullets, ambiguous dates, and paragraphs in entry sections", () => {
    const sample = [
      "Dewi Lestari",
      "dewi@example.com",
      "",
      "WORK EXPERIENCE",
      "Random unattached line in experience section.",
      "Software Engineer | 13/2024 - 05/2025",
      "",
      "CUSTOM HOBBY SECTION",
      "Reading technical blogs.",
    ].join("\n");

    const { warnings } = parseResumeTextWithWarnings(sample, { fromOcr: true });
    const kinds = new Set(warnings.map((w) => w.kind));

    expect(kinds.has("from_ocr")).toBe(true);
    expect(kinds.has("ambiguous_date")).toBe(true);
    expect(kinds.has("empty_bullets")).toBe(true);
    expect(kinds.has("paragraph_in_entry_section")).toBe(true);
    expect(kinds.has("unknown_section")).toBe(true);
  });
});

describe("preamble summary", () => {
  it("keeps the paragraph between the contact block and the first heading as a Summary section", () => {
    const text = [
      "KEVIN SAFRISAL MAULANA",
      "+62 821 3260 9848 | kevin@example.com",
      "Jakarta, Indonesia",
      "",
      "A highly motivated engineer with strong full-stack skills and a track record of shipping web applications",
      "end to end across several teams.",
      "",
      "WORK EXPERIENCE",
      "Intern, PT Contoh    Sep 2026 - Present",
    ].join("\n");
    const resume = parseResumeText(text);
    expect(resume.header.fullName).toBe("KEVIN SAFRISAL MAULANA");
    expect(resume.header.location).toBe("Jakarta, Indonesia");
    expect(resume.sections[0].title).toBe("Summary");
    expect(JSON.stringify(resume.sections[0].blocks)).toContain("highly motivated engineer");
  });
});

describe("company line above the role line", () => {
  it("uses the preceding company line as organization instead of a bullet or paragraph", () => {
    const text = [
      "KEVIN",
      "kevin@example.com",
      "",
      "WORK EXPERIENCE",
      "PT Bank Negara Indonesia (Central Jakarta)",
      "IT Project Manager Intern    Sep 2026 - Present",
      "Governed a 241-working-day master schedule for 8,904 test cases across the release.",
      "PT SHARP Electronics Indonesia (Karawang, West Java)",
      "Production Engineering Intern    Nov 2025 - Feb 2026",
      "Developed a quality prediction system using deep learning methods.",
    ].join("\n");
    const resume = parseResumeText(text);
    const entries = resume.sections[0].blocks.filter((b) => b.type === "entry");
    expect(entries).toHaveLength(2);
    const [a, b] = entries as { organization?: string; location?: string; bullets: unknown[] }[];
    expect(a.organization).toBe("PT Bank Negara Indonesia");
    expect(a.location).toBe("Central Jakarta");
    expect(a.bullets).toHaveLength(1);
    expect(b.organization).toBe("PT SHARP Electronics Indonesia");
    expect(b.location).toBe("Karawang, West Java");
    expect(resume.sections[0].blocks.some((x) => x.type === "paragraph")).toBe(false);
  });
});

describe("non-standard headings, company/location lines, and undated research projects", () => {
  it("maps non-standard ALL CAPS headings to canonical kinds while preserving original titles", () => {
    expect(getCanonicalSection("EDUCATION LEVEL")).toBe("education");
    expect(getCanonicalSection("EDUCATION BACKGROUND")).toBe("education");
    expect(getCanonicalSection("PENDIDIKAN")).toBe("education");
    expect(getCanonicalSection("WORK HISTORY")).toBe("experience");
    expect(getCanonicalSection("PROFESSIONAL EXPERIENCE")).toBe("experience");
    expect(getCanonicalSection("PENGALAMAN KERJA")).toBe("experience");
    expect(getCanonicalSection("KEAHLIAN")).toBe("skills");
    expect(getCanonicalSection("PROYEK")).toBe("projects");
    expect(getCanonicalSection("RESEARCH PROJECT")).toBe("projects");
    expect(getCanonicalSection("ORGANIZATION")).toBe("organisations");
    expect(getCanonicalSection("COMMITTEE")).toBe("organisations");
    expect(getCanonicalSection("AWARDS")).toBe("achievements");
    expect(getCanonicalSection("PUBLICATIONS")).toBe("publications");
    expect(getCanonicalSection("SKILLS, ACHIEVEMENTS & OTHER EXPERIENCE")).toBe("skills");
  });

  it("extracts organization + location above/below title and parses undated research project entries", () => {
    const raw = readImportFixture("cv-company-loc-projects.txt");
    const { resume, warnings } = parseResumeTextWithWarnings(raw, {
      resumeName: "synthetic-company-loc",
    });

    expect(resume.sections.map((s) => s.title)).toEqual([
      "Work History",
      "EDUCATION BACKGROUND",
      "RESEARCH PROJECT",
      "ORGANIZATION",
      "COMMITTEE",
      "Skills, Achievements & Other Experience",
    ]);

    const work = resume.sections[0];
    expect(work.blocks).toHaveLength(4);
    expect(work.blocks[3]).toMatchObject({ type: "entry", title: "Freelance Web Developer (Remote/Bandung)" });
    expect(work.blocks[2]).toMatchObject({ bullets: [expect.objectContaining({ text: expect.stringContaining("end-to-end test suites") })] });
    expect(work.blocks[0]).toMatchObject({
      type: "entry",
      title: "IT Governance (Project Manager Intern) - Magang Nasional",
      organization: "PT Bank Nusantara Jaya",
      location: "Central Jakarta",
      start: "2025-09",
      current: true,
    });
    expect(work.blocks[1]).toMatchObject({
      type: "entry",
      title: "Automation Engineering Intern",
      organization: "PT Cahaya Manufaktur Indonesia",
      location: "Karawang, West Java",
      start: "2025-01",
      end: "2025-04",
    });
    expect(work.blocks[2]).toMatchObject({
      type: "entry",
      title: "Software Engineer Intern",
      organization: "PT Samudera Digital",
      location: "Surabaya, East Java",
      start: "2024-07",
      end: "2024-10",
    });

    const projects = resume.sections[2];
    expect(projects.blocks).toHaveLength(2);
    expect(projects.blocks[0]).toMatchObject({
      type: "entry",
      title: "Smart Grid Load Forecasting System",
      start: "",
      end: "",
    });
    if (projects.blocks[0].type === "entry") {
      expect(projects.blocks[0].bullets).toHaveLength(2);
    }
    expect(projects.blocks[1]).toMatchObject({
      type: "entry",
      title: "Automated Greenhouse Climate Controller",
    });
    if (projects.blocks[1].type === "entry") {
      expect(projects.blocks[1].bullets).toHaveLength(2);
    }

    const org = resume.sections[3];
    expect(org.blocks[0]).toMatchObject({
      type: "entry",
      title: "Himpunan Mahasiswa Elektro (HME)",
      subtitle: "Head of Media Division",
    });

    const committee = resume.sections[4];
    expect(committee.blocks[0]).toMatchObject({
      type: "entry",
      title: "Tech Innovation Expo 2024",
      subtitle: "Logistics Coordinator",
    });

    const skills = resume.sections[5];
    expect(skills.blocks.every((b) => b.type === "labeledLine")).toBe(true);
    expect(skills.blocks[0]).toMatchObject({
      type: "labeledLine",
      label: "Programming Languages",
      value: "TypeScript, Python, C++, SQL, and Go.",
    });

    expect(warnings.some((w) => w.kind === "paragraph_in_entry_section")).toBe(false);
    expect(warnings.some((w) => w.kind === "unknown_section")).toBe(false);
    expect(warnings.some((w) => w.kind === "undated_entry")).toBe(true);
  });
});

describe("org+date header with role below, and projects titled with links", () => {
  it("maps company line to organization and role line to title; project links go to subtitle", () => {
    const { resume } = parseResumeTextWithWarnings(readImportFixture("cv-org-date-role-links.txt"), { resumeName: "synthetic" });
    const exp = resume.sections[0];
    expect(exp.blocks).toHaveLength(2);
    expect(exp.blocks[0]).toMatchObject({ type: "entry", title: "Founder & Full-Stack Developer (Remote / Bandung)", organization: "Studio Pixel", start: "2024", current: true });
    expect(exp.blocks[1]).toMatchObject({ type: "entry", title: "Backend Engineer Intern", organization: "PT Maju Bersama", location: "Jakarta", start: "2025-09" });
    expect((exp.blocks[1] as { bullets: unknown[] }).bullets).toHaveLength(2);

    const proj = resume.sections[1];
    expect(proj.blocks).toHaveLength(2);
    expect(proj.blocks[0]).toMatchObject({ type: "entry", title: "TaskNest: team task tracker", subtitle: "tasknest.example.com | github.com/dewi/tasknest" });
    expect((proj.blocks[0] as { bullets: unknown[] }).bullets).toHaveLength(2);
    expect(proj.blocks[1]).toMatchObject({ type: "entry", title: "Quick Notes: markdown notes app", subtitle: "notes.example.dev" });
  });
});

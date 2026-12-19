import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { parseResume } from "@/lib/schema/resume";
import {
  normalizeSingleDate,
  parseDateRange,
  parseResumeText,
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
});

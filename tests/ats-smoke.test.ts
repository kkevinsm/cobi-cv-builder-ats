import path from "path";
import { describe, expect, it } from "vitest";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { parseResume } from "@/lib/schema/resume";
import { FONT_METAS } from "@/lib/schema/fonts";
import { renderResumePdfBuffer } from "@/lib/render/pdf/render-pdf";
import sampleFixture from "@/fixtures/sample-resume.json";
import skillsFixture from "@/fixtures/skills-achievements.json";

type ExtractedItem = {
  str: string;
  page: number;
  x: number;
  y: number;
};

async function extractPdfItems(buffer: Uint8Array): Promise<ExtractedItem[]> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
  });
  const doc = await loadingTask.promise;
  const items: ExtractedItem[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    for (const raw of content.items) {
      if ("str" in raw && raw.str.trim()) {
        items.push({
          str: raw.str,
          page: p,
          x: raw.transform[4],
          y: raw.transform[5],
        });
      }
    }
  }

  await loadingTask.destroy();
  return items;
}

describe("ATS PDF smoke test", () => {
  const fontsDir = path.join(process.cwd(), "public", "fonts");

  it("renders sample-resume.json as a lightweight text PDF passing ATS checks", async () => {
    const resume = parseResume(sampleFixture);
    const bytes = await renderResumePdfBuffer(resume, fontsDir);

    expect(bytes.byteLength).toBeGreaterThan(1000);
    expect(bytes.byteLength).toBeLessThan(150 * 1024);

    const items = await extractPdfItems(bytes);
    const fullText = items.map((i) => i.str).join(" ");

    // No replacement character U+FFFD
    expect(fullText).not.toContain("\uFFFD");

    // Key header & content strings appear
    expect(fullText).toContain("Rina Wulandari");
    expect(fullText).toContain("rina.wulandari@example.com");
    expect(fullText).toContain("github.com/rinawulandari");
    expect(fullText).toContain("Software Engineer Intern, PT Teknologi Nusantara");
    expect(fullText).toContain("Bachelor of Informatics, Institut Teknologi Nusantara");
    expect(fullText).toContain("Programming Languages:");

    // Section order in extracted text matches resume.sections order
    const sectionTitles = resume.sections
      .filter((s) => s.visible)
      .map((s) => s.title.toUpperCase());
    let lastPos = -1;
    for (const title of sectionTitles) {
      const idx = fullText.indexOf(title);
      expect(idx).toBeGreaterThan(lastPos);
      lastPos = idx;
    }

    // Entry date appears on the same line (same page and y within 2pt) as entry title
    const titleItem = items.find((i) => i.str.includes("Software Engineer Intern"));
    const dateItem = items.find((i) => i.str.includes("Feb 2026 - Jul 2026"));
    expect(titleItem).toBeDefined();
    expect(dateItem).toBeDefined();
    if (titleItem && dateItem) {
      expect(titleItem.page).toBe(dateItem.page);
      expect(Math.abs(titleItem.y - dateItem.y)).toBeLessThanOrEqual(2);
    }
  });

  it("renders skills-achievements.json with all labeled lines and no U+FFFD", async () => {
    const resume = parseResume(skillsFixture);
    const bytes = await renderResumePdfBuffer(resume, fontsDir);
    const items = await extractPdfItems(bytes);
    const fullText = items.map((i) => i.str).join(" ");

    expect(fullText).not.toContain("\uFFFD");
    expect(fullText).toContain("Hard Skills/Technical:");
    expect(fullText).toContain("Programming Languages:");
    expect(fullText).toContain("Database Management:");
    expect(fullText).toContain("Frameworks & Libraries:");
    expect(fullText).toContain("Soft Skills:");
    expect(fullText).toContain("Languages:");
    expect(fullText).toContain("Achievement:");
    expect(fullText).toContain("Participant:");
  });
});

describe("Header links", () => {
  it("shows links without https:// and keeps them clickable in the PDF", async () => {
    const resume = parseResume(sampleFixture);
    resume.header.email = "rina@example.com";
    resume.header.links = [
      { label: "GitHub", url: "https://github.com/rinawulandari" },
      { label: "Portfolio", url: "rinawulandari.example.dev" },
    ];
    const bytes = await renderResumePdfBuffer(resume, path.join(process.cwd(), "public", "fonts"));

    const items = await extractPdfItems(bytes);
    const text = items.map((i) => i.str).join(" ");
    expect(text).toContain("github.com/rinawulandari");
    expect(text).toContain("rinawulandari.example.dev");
    expect(text).not.toContain("https://");

    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(bytes), useWorkerFetch: false }).promise;
    const annots = await (await doc.getPage(1)).getAnnotations();
    const urls = annots.map((a) => a.url).filter(Boolean);
    expect(urls).toContain("https://github.com/rinawulandari");
    // pdf.js appends "/" to a bare-domain URL
    expect(urls).toContain("https://rinawulandari.example.dev/");
    expect(urls).toContain("mailto:rina@example.com");
  });
});

describe("Bundled fonts", () => {
  for (const meta of Object.values(FONT_METAS)) {
    it(`renders ${meta.uiName} with extractable text and a small file`, async () => {
      const resume = parseResume(sampleFixture);
      resume.style.font = meta.id;
      const bytes = await renderResumePdfBuffer(resume, path.join(process.cwd(), "public", "fonts"));
      const text = (await extractPdfItems(bytes)).map((i) => i.str).join(" ");
      expect(text).toContain("Rina Wulandari");
      expect(text).not.toContain("\uFFFD");
      expect(bytes.byteLength).toBeLessThan(200 * 1024);
    });
  }
});

describe("Header spacing", () => {
  it("keeps the name line clear of the contact line", async () => {
    const resume = parseResume(sampleFixture);
    resume.header.headline = undefined;
    resume.header.fullName = "RINA WULANDARI";
    const bytes = await renderResumePdfBuffer(resume, path.join(process.cwd(), "public", "fonts"));
    const lines = (await extractPdfItems(bytes)).filter((i) => i.page === 1);
    const nameY = lines.find((i) => i.str.includes("RINA WULANDARI"))!.y;
    const next = Math.max(...lines.filter((i) => i.y < nameY - 1).map((i) => i.y));
    expect(nameY - next).toBeGreaterThanOrEqual(resume.style.nameSize);
  });

  it("grows section spacing when sectionGap increases", async () => {
    const fonts = path.join(process.cwd(), "public", "fonts");
    const tight = parseResume(sampleFixture);
    const loose = parseResume(sampleFixture);
    tight.style.sectionGap = 0.3;
    loose.style.sectionGap = 1.5;
    const y = async (r: typeof tight) =>
      (await extractPdfItems(await renderResumePdfBuffer(r, fonts))).find((i) => i.str.startsWith("WORK") || i.str.startsWith("Work"))!.y;
    expect(await y(tight)).toBeGreaterThan(await y(loose));
  });
});

describe("Calibri", () => {
  it("menyematkan Calibri asli, bukan pengganti", async () => {
    const resume = parseResume(sampleFixture);
    resume.style.font = "calibri";
    const bytes = await renderResumePdfBuffer(resume, path.join(process.cwd(), "public", "fonts"));
    const raw = Buffer.from(bytes).toString("latin1");
    expect(raw).toMatch(/BaseFont ?\/[A-Z]{6}\+Calibri/);
    expect(raw).not.toMatch(/Carlito|Arimo/);
  });
});

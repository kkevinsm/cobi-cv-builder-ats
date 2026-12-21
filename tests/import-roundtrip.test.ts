import path from "path";
import { describe, expect, it, vi } from "vitest";
import { parseResume, type EntryBlock } from "@/lib/schema/resume";
import { renderResumePdfBuffer } from "@/lib/render/pdf/render-pdf";
import { buildResumeDocxBlob } from "@/lib/render/docx/build-docx";
import { extractPdfText } from "@/lib/import/pdf-text";
import { extractDocxText } from "@/lib/import/docx-text";
import { parseResumeText } from "@/lib/import/heuristic-parser";
import { ocrImage, type CreateOcrWorkerFn } from "@/lib/import/ocr";
import sampleFixture from "@/fixtures/sample-resume.json";

function collectEntries(resume: ReturnType<typeof parseResume>): EntryBlock[] {
  return resume.sections.flatMap((s) =>
    s.blocks.filter((b): b is EntryBlock => b.type === "entry")
  );
}

describe("PDF import round-trip", () => {
  it("renders sample-resume.json to PDF, extracts text, and parses matching fields", async () => {
    const original = parseResume(sampleFixture);
    const fontsDir = path.join(process.cwd(), "public", "fonts");
    const pdfBytes = await renderResumePdfBuffer(original, fontsDir);

    const extracted = await extractPdfText(pdfBytes);
    expect(extracted.hasAnyText).toBe(true);
    expect(extracted.needsOcr).toBe(false);
    expect(extracted.emptyPages).toEqual([]);
    expect(extracted.pageCount).toBeGreaterThanOrEqual(1);

    const imported = parseResume(parseResumeText(extracted.text));

    expect(imported.header.fullName).toBe(original.header.fullName);
    expect(imported.header.email).toBe(original.header.email);
    expect(imported.sections).toHaveLength(
      original.sections.filter((s) => s.visible).length
    );

    const originalEntries = collectEntries(original);
    const importedEntries = collectEntries(imported);
    expect(importedEntries.length).toBe(originalEntries.length);

    for (let i = 0; i < originalEntries.length; i++) {
      expect(importedEntries[i].start).toBe(originalEntries[i].start);
      expect(importedEntries[i].end).toBe(originalEntries[i].end);
      expect(importedEntries[i].current).toBe(originalEntries[i].current);
    }
  });
});

describe("DOCX import round-trip", () => {
  it("builds DOCX from sample-resume.json, extracts via mammoth, and parses matching fields", async () => {
    const original = parseResume(sampleFixture);
    const blob = await buildResumeDocxBlob(original);
    const buffer = await blob.arrayBuffer();

    const extracted = await extractDocxText(buffer);
    expect(extracted.text.length).toBeGreaterThan(100);

    const imported = parseResume(parseResumeText(extracted.text));

    expect(imported.header.fullName).toBe(original.header.fullName);
    expect(imported.header.email).toBe(original.header.email);
    expect(imported.sections).toHaveLength(
      original.sections.filter((s) => s.visible).length
    );

    const originalEntries = collectEntries(original);
    const importedEntries = collectEntries(imported);
    expect(importedEntries.length).toBe(originalEntries.length);

    for (let i = 0; i < originalEntries.length; i++) {
      expect(importedEntries[i].start).toBe(originalEntries[i].start);
      expect(importedEntries[i].end).toBe(originalEntries[i].end);
      expect(importedEntries[i].current).toBe(originalEntries[i].current);
    }
  });
});

describe("OCR module isolation", () => {
  it("runs ocrImage with an injected mock worker and reports progress", async () => {
    const terminate = vi.fn().mockResolvedValue(undefined);
    const recognize = vi.fn().mockResolvedValue({
      data: { text: "Jane Doe\njane@example.com", confidence: 92 },
    });

    const mockCreateWorker: CreateOcrWorkerFn = async (_langs, onStatus) => {
      onStatus?.("recognizing text", 0.5);
      return { recognize, terminate };
    };

    const progressUpdates: number[] = [];
    const result = await ocrImage(
      new Blob(["fake-image"], { type: "image/png" }),
      {
        onProgress: (p) => progressUpdates.push(p.overallProgress),
      },
      mockCreateWorker
    );

    expect(result.text).toBe("Jane Doe\njane@example.com");
    expect(result.pages[0].confidence).toBe(92);
    expect(progressUpdates).toEqual([0.5, 1]);
    expect(terminate).toHaveBeenCalledTimes(1);
  });
});

import { describe, expect, it } from "vitest";
import {
  formatContactItems,
  formatDateRange,
  formatYearMonth,
  getDefaultExportFilename,
  parseInlineRuns,
  serializeInlineRuns,
} from "@/lib/render/layout";

describe("formatYearMonth & formatDateRange", () => {
  it("formats MMM YYYY in en and id", () => {
    expect(formatYearMonth("2026-08", "MMM YYYY", "en")).toBe("Aug 2026");
    expect(formatYearMonth("2026-08", "MMM YYYY", "id")).toBe("Agu 2026");
    expect(formatYearMonth("2026-12", "MMM YYYY", "id")).toBe("Des 2026");
  });

  it("formats MM/YYYY and MMMM YYYY", () => {
    expect(formatYearMonth("2026-09", "MM/YYYY", "en")).toBe("09/2026");
    expect(formatYearMonth("2026-09", "MMMM YYYY", "en")).toBe("September 2026");
    expect(formatYearMonth("2026-08", "MMMM YYYY", "id")).toBe("Agustus 2026");
  });

  it("formats date range with current flag according to locale", () => {
    expect(formatDateRange("2025-01", "2026-05", true, "MMM YYYY", "en")).toBe(
      "Jan 2025 - Present"
    );
    expect(formatDateRange("2025-01", "", true, "MMM YYYY", "id")).toBe(
      "Jan 2025 - Sekarang"
    );
    expect(formatDateRange("2025-01", "2026-05", false, "MM/YYYY", "en")).toBe(
      "01/2025 - 05/2026"
    );
    expect(formatDateRange("", "", false, "MMM YYYY", "en")).toBe("");
  });
});

describe("parseInlineRuns", () => {
  const r = (text: string, f: Partial<{ bold: boolean; italic: boolean; underline: boolean }> = {}) => ({
    text, bold: false, italic: false, underline: false, ...f,
  });

  it("parses bold, italic, and bold-italic runs", () => {
    expect(parseInlineRuns("Built **Next.js** and *TypeScript* with ***strict*** mode")).toEqual([
      r("Built "), r("Next.js", { bold: true }), r(" and "), r("TypeScript", { italic: true }),
      r(" with "), r("strict", { bold: true, italic: true }), r(" mode"),
    ]);
  });

  it("preserves plain text without markers", () => {
    expect(parseInlineRuns("Plain text")).toEqual([r("Plain text")]);
  });

  it("parses underline, also combined with bold", () => {
    expect(parseInlineRuns("a __under__ and __**both**__")).toEqual([
      r("a "), r("under", { underline: true }), r(" and "), r("both", { bold: true, underline: true }),
    ]);
  });

  it("round-trips formatted runs, including literal * _ and backslash", () => {
    const runs = [
      r("5 * 3 = 15, snake_case "), r("tebal", { bold: true }), r(" "), r("miring", { italic: true }),
      r(" "), r("garis", { underline: true }), r(" "), r("semua", { bold: true, italic: true, underline: true }),
      r(" path\\x"),
    ];
    expect(parseInlineRuns(serializeInlineRuns(runs))).toEqual(runs);
  });
});

describe("contact & filename helpers", () => {
  it("formats contact items and normalizes URLs", () => {
    const items = formatContactItems({
      fullName: "Kevin",
      location: "Surabaya",
      phone: "+62 812",
      email: "kevin@example.com",
      links: [{ label: "GitHub", url: "https://github.com/kkevinsm/" }],
    });
    expect(items).toEqual([
      { text: "Surabaya" },
      { text: "+62 812" },
      { text: "kevin@example.com", href: "mailto:kevin@example.com" },
      { text: "github.com/kkevinsm", href: "https://github.com/kkevinsm/" },
    ]);
  });

  it("generates default export filename", () => {
    expect(getDefaultExportFilename("Kevin Safrisal Maulana", 2026)).toBe(
      "CV_KEVIN_SAFRISAL_MAULANA_2026.pdf"
    );
  });
});

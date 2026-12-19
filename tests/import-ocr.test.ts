import { describe, expect, it } from "vitest";
import {
  computeOcrRenderScale,
  DEFAULT_OCR_SCALE,
  joinOcrPages,
  MAX_OCR_CANVAS_SIDE,
  postProcessOcrText,
  preprocessImageData,
} from "@/lib/import/ocr";
import { parseResumeTextWithWarnings } from "@/lib/import/heuristic-parser";

describe("OCR pixel preprocessing", () => {
  it("converts grayscale/low-contrast pixels to binarized 0/255 output", () => {
    // 4x1 image: dark gray text pixels and light gray background pixels
    const data = new Uint8ClampedArray([
      40, 45, 50, 255, // dark text
      55, 60, 65, 255, // dark text
      200, 205, 210, 255, // light background
      220, 225, 230, 255, // light background
    ]);

    const result = preprocessImageData({ data, width: 4, height: 1 });

    expect(result.width).toBe(4);
    expect(result.height).toBe(1);
    expect(result.data).toHaveLength(16);

    // Dark pixels become black (0), light pixels become white (255)
    expect(result.data[0]).toBe(0);
    expect(result.data[4]).toBe(0);
    expect(result.data[8]).toBe(255);
    expect(result.data[12]).toBe(255);
    // Alpha is always opaque 255
    expect(result.data[3]).toBe(255);
    expect(result.data[15]).toBe(255);
  });

  it("handles transparent and uniform images without NaN or errors", () => {
    const data = new Uint8ClampedArray([
      0, 0, 0, 0, // transparent -> white
      255, 255, 255, 255,
    ]);
    const result = preprocessImageData({ data, width: 2, height: 1 });
    expect(result.data[0]).toBe(255);
    expect(result.data[4]).toBe(255);
  });
});

describe("OCR render scale", () => {
  it("uses ~300 DPI default scale and caps longest side for memory safety", () => {
    // Standard A4 ~595x842 pt at 300 DPI (~4.17x) -> ~2480x3508 <= 3600
    const normalScale = computeOcrRenderScale(595, 842);
    expect(normalScale).toBeCloseTo(DEFAULT_OCR_SCALE, 3);

    // Huge poster page 2000x3000 pt must be capped so longest side <= MAX_OCR_CANVAS_SIDE
    const capped = computeOcrRenderScale(2000, 3000);
    expect(capped * 3000).toBeLessThanOrEqual(MAX_OCR_CANVAS_SIDE);
  });
});

describe("OCR text post-processing", () => {
  it("fixes O/l/I/S digit misreads ONLY inside date tokens", () => {
    const input = [
      "Senior Software Engineer | Jan 2O24 - Present",
      "Led OS and IOS migration for l5 services",
      "Frontend Intern | O8/2O2l - ll/2O2l",
      "2O2O - 2O2S",
    ].join("\n");

    const output = postProcessOcrText(input);

    expect(output).toContain("Jan 2024 - Present");
    // Normal words like "OS", "IOS", "l5 services" outside date patterns must NOT be altered
    expect(output).toContain("Led OS and IOS migration for l5 services");
    expect(output).toContain("08/2021 - 11/2021");
    expect(output).toContain("2020 - 2025");
  });

  it("normalizes misread bullet glyphs when adjacent lines match or followed by uppercase", () => {
    const input = [
      "e Built REST APIs with Node.js",
      "« Improved query latency by 35%",
      "© Automated CI/CD pipeline",
      "* Mentored 3 junior engineers",
      "» Delivered on schedule",
      "e commerce platform maintenance",
    ].join("\n");

    const output = postProcessOcrText(input);
    const lines = output.split("\n");

    expect(lines[0]).toBe("• Built REST APIs with Node.js");
    expect(lines[1]).toBe("• Improved query latency by 35%");
    expect(lines[2]).toBe("• Automated CI/CD pipeline");
    expect(lines[3]).toBe("• Mentored 3 junior engineers");
    expect(lines[4]).toBe("• Delivered on schedule");
    // Neighbor line 4 is a bullet, so neighbor check applies; test standalone lowercase separately
  });

  it("does not convert standalone 'e ' followed by lowercase without bullet neighbors", () => {
    const output = postProcessOcrText("e commerce platform");
    expect(output).toBe("e commerce platform");
  });

  it("joins hyphenated words broken across lines and removes <=2 char symbol garbage", () => {
    const input = [
      "|",
      "•",
      "Implemented a scalable micro-",
      "service architecture for payments.",
      "--",
    ].join("\n");

    const output = postProcessOcrText(input);
    expect(output).toBe("Implemented a scalable microservice architecture for payments.");
  });
});

describe("postProcessOcrText bullet glyphs", () => {
  it("normalizes common misread bullets", () => {
    const out = postProcessOcrText("¢ Integrated 22 PLCs and HMIs across workstations\n= Supported field technicians in calibration");
    expect(out).toContain("• Integrated 22 PLCs");
    expect(out).toContain("• Supported field technicians");
  });
});

describe("Multi-page OCR joining", () => {
  it("orders pages sequentially, skips empty pages, and joins hyphenated words across page breaks", () => {
    const merged = joinOcrPages([
      { pageNumber: 3, text: "service architecture across teams." },
      { pageNumber: 2, text: "   " },
      { pageNumber: 1, text: "Designed a scalable micro-" },
    ]);

    expect(merged).toBe("Designed a scalable microservice architecture across teams.");
  });

  it("keeps an entry and its subtitle/bullets intact across a page boundary", () => {
    const merged = joinOcrPages([
      {
        pageNumber: 1,
        text: [
          "Rina Wijaya",
          "rina@example.com",
          "",
          "WORK EXPERIENCE",
          "Backend Engineer, PT Mega Data Jan 2024 - Present",
        ].join("\n"),
      },
      {
        pageNumber: 2,
        text: [
          "Platform Team | Jakarta, Indonesia",
          "• Built distributed job queues with Redis and Go.",
          "• Reduced API p95 latency by 40%.",
          "EDUCATION",
          "B.Sc. in Informatics, ITB 2019 - 2023",
        ].join("\n"),
      },
    ]);

    const { resume } = parseResumeTextWithWarnings(merged, { fromOcr: true });
    expect(resume.sections.map((s) => s.title)).toEqual(["Work Experience", "Education"]);
    const expEntry = resume.sections[0].blocks[0];
    expect(expEntry).toMatchObject({
      type: "entry",
      title: "Backend Engineer",
      organization: "PT Mega Data",
      subtitle: "Platform Team",
      location: "Jakarta, Indonesia",
    });
    if (expEntry.type === "entry") {
      expect(expEntry.bullets).toHaveLength(2);
    }
  });
});

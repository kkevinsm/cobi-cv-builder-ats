import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { parseResume } from "@/lib/schema/resume";
import { buildResumeDocxBlob } from "@/lib/render/docx/build-docx";
import { formatSectionTitle, whatsappHref } from "@/lib/render/layout";
import kevinFixture from "@/fixtures/kevin-v13-swe.json";

describe("whatsappHref", () => {
  it("normalizes Indonesian and international numbers", () => {
    expect(whatsappHref("+62 821 3260 9848")).toBe("https://wa.me/6282132609848");
    expect(whatsappHref("0821-3260-9848")).toBe("https://wa.me/6282132609848");
    expect(whatsappHref("12")).toBeUndefined();
  });
});

describe("DOCX export", () => {
  it("keeps text, order, links and real Word bullets without tables", async () => {
    const resume = parseResume(kevinFixture);
    resume.header.phone = "+62 821 3260 9848";
    resume.header.email = "kevin@example.com";
    resume.header.links = [{ url: "https://github.com/kkevinsm" }];

    const blob = await buildResumeDocxBlob(resume);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const xml = await zip.file("word/document.xml")!.async("string");
    const rels = await zip.file("word/_rels/document.xml.rels")!.async("string");
    const text = (xml.match(/<w:t[ >][^<]*|<w:t>[^<]*/g) ?? []).map((t) => t.replace(/<w:t[^>]*>/, "")).join(" ").replace(/&amp;/g, "&");

    expect(text).toContain("Kevin Safrisal Maulana");
    expect(text).toContain("github.com/kkevinsm".replace("https://", ""));
    expect(text).not.toContain("https://");
    expect(rels).toContain("https://wa.me/6282132609848");
    expect(rels).toContain("mailto:kevin@example.com");
    expect(rels).toContain("https://github.com/kkevinsm");
    expect(xml).not.toContain("<w:tbl>");
    expect(xml).toContain("<w:numPr>");
    expect(xml).not.toContain("<w:drawing");

    const titles = resume.sections.filter((s) => s.visible).map((s) => formatSectionTitle(s.title, resume.style.headingCase));
    let last = -1;
    for (const t of titles) {
      const i = text.indexOf(t);
      expect(i).toBeGreaterThan(last);
      last = i;
    }
  });
});

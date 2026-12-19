import { Font } from "@react-pdf/renderer";
import { FONT_METAS } from "@/lib/schema/fonts";
import type { FontId } from "@/lib/schema/resume";

const registeredFonts = new Set<string>();

export function resolveEffectiveFontId(fontId: FontId): FontId {
  const meta = FONT_METAS[fontId];
  if (meta && meta.bundled) return fontId;
  return "carlito";
}

export function registerPdfFont(fontId: FontId, fontsBaseUrl: string): string {
  const effectiveId = resolveEffectiveFontId(fontId);
  const meta = FONT_METAS[effectiveId];
  const cacheKey = `${effectiveId}::${fontsBaseUrl}`;

  if (registeredFonts.has(cacheKey)) {
    return meta.familyName;
  }

  const normalizedBase = fontsBaseUrl.replace(/\/+$/, "");
  const dir = `${normalizedBase}/${meta.folder}`;

  Font.register({
    family: meta.familyName,
    fonts: [
      { src: `${dir}/${meta.files.regular}`, fontWeight: 400, fontStyle: "normal" },
      { src: `${dir}/${meta.files.bold}`, fontWeight: 700, fontStyle: "normal" },
      { src: `${dir}/${meta.files.italic}`, fontWeight: 400, fontStyle: "italic" },
      { src: `${dir}/${meta.files.boldItalic}`, fontWeight: 700, fontStyle: "italic" },
    ],
  });

  // Disable automatic hyphenation so ATS text extraction never splits words with hyphens
  Font.registerHyphenationCallback((word) => [word]);

  registeredFonts.add(cacheKey);
  return meta.familyName;
}

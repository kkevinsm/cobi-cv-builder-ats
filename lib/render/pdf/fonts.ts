import { Font } from "@react-pdf/renderer";
import { FONT_METAS } from "@/lib/schema/fonts";
import type { FontId } from "@/lib/schema/resume";
import type { CalibriFiles } from "@/lib/fonts/calibri";

const registeredFonts = new Set<string>();

/** Calibri tanpa berkas dari perangkat pengguna jatuh ke Arimo (Arial) agar PDF tetap jadi. */
export function resolveEffectiveFontId(fontId: FontId, calibri?: CalibriFiles | null): FontId {
  if (fontId === "calibri") return calibri ? "calibri" : "arimo";
  return FONT_METAS[fontId]?.bundled ? fontId : "arimo";
}

// react-pdf membaca data URI di browser maupun Node; blob URL hanya jalan di browser.
function toUrl(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:font/ttf;base64,${btoa(bin)}`;
}

export function registerPdfFont(
  fontId: FontId,
  fontsBaseUrl: string,
  calibri?: CalibriFiles | null
): string {
  const effectiveId = resolveEffectiveFontId(fontId, calibri);

  if (effectiveId === "calibri" && calibri) {
    const family = `Calibri${calibri.version}`;
    if (!registeredFonts.has(family)) {
      Font.register({
        family,
        fonts: [
          { src: toUrl(calibri.regular), fontWeight: 400, fontStyle: "normal" },
          { src: toUrl(calibri.bold ?? calibri.regular), fontWeight: 700, fontStyle: "normal" },
          { src: toUrl(calibri.italic ?? calibri.regular), fontWeight: 400, fontStyle: "italic" },
          {
            src: toUrl(calibri.boldItalic ?? calibri.bold ?? calibri.regular),
            fontWeight: 700,
            fontStyle: "italic",
          },
        ],
      });
      Font.registerHyphenationCallback((word) => [word]);
      registeredFonts.add(family);
    }
    return family;
  }

  const meta = FONT_METAS[effectiveId];
  const cacheKey = `${effectiveId}::${fontsBaseUrl}`;
  if (registeredFonts.has(cacheKey)) return meta.familyName;

  const dir = `${fontsBaseUrl.replace(/\/+$/, "")}/${meta.folder}`;
  const files = meta.files!;
  Font.register({
    family: meta.familyName,
    fonts: [
      { src: `${dir}/${files.regular}`, fontWeight: 400, fontStyle: "normal" },
      { src: `${dir}/${files.bold}`, fontWeight: 700, fontStyle: "normal" },
      { src: `${dir}/${files.italic}`, fontWeight: 400, fontStyle: "italic" },
      { src: `${dir}/${files.boldItalic}`, fontWeight: 700, fontStyle: "italic" },
    ],
  });
  // Disable automatic hyphenation so ATS text extraction never splits words with hyphens
  Font.registerHyphenationCallback((word) => [word]);
  registeredFonts.add(cacheKey);
  return meta.familyName;
}

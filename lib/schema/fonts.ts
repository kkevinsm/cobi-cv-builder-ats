import type { FontId } from "./resume";

export type FontMeta = {
  id: FontId;
  uiName: string;
  familyName: string;
  docxName: string;
  hasCommercialEquivalent: boolean;
  bundled: boolean;
  folder: string;
  files: {
    regular: string;
    bold: string;
    italic: string;
    boldItalic: string;
  };
};

export const FONT_METAS: Record<FontId, FontMeta> = {
  carlito: {
    id: "carlito",
    uiName: "Calibri (Carlito)",
    familyName: "Carlito",
    docxName: "Calibri",
    hasCommercialEquivalent: true,
    bundled: true,
    folder: "carlito",
    files: {
      regular: "Carlito-Regular.ttf",
      bold: "Carlito-Bold.ttf",
      italic: "Carlito-Italic.ttf",
      boldItalic: "Carlito-BoldItalic.ttf",
    },
  },
  arimo: {
    id: "arimo",
    uiName: "Arial (Arimo)",
    familyName: "Arimo",
    docxName: "Arial",
    hasCommercialEquivalent: true,
    bundled: false,
    folder: "arimo",
    files: {
      regular: "Arimo-Regular.ttf",
      bold: "Arimo-Bold.ttf",
      italic: "Arimo-Italic.ttf",
      boldItalic: "Arimo-BoldItalic.ttf",
    },
  },
  tinos: {
    id: "tinos",
    uiName: "Times New Roman (Tinos)",
    familyName: "Tinos",
    docxName: "Times New Roman",
    hasCommercialEquivalent: true,
    bundled: true,
    folder: "tinos",
    files: {
      regular: "Tinos-Regular.ttf",
      bold: "Tinos-Bold.ttf",
      italic: "Tinos-Italic.ttf",
      boldItalic: "Tinos-BoldItalic.ttf",
    },
  },
  caladea: {
    id: "caladea",
    uiName: "Cambria (Caladea)",
    familyName: "Caladea",
    docxName: "Cambria",
    hasCommercialEquivalent: true,
    bundled: true,
    folder: "caladea",
    files: {
      regular: "Caladea-Regular.ttf",
      bold: "Caladea-Bold.ttf",
      italic: "Caladea-Italic.ttf",
      boldItalic: "Caladea-BoldItalic.ttf",
    },
  },
  gelasio: {
    id: "gelasio",
    uiName: "Georgia (Gelasio)",
    familyName: "Gelasio",
    docxName: "Georgia",
    hasCommercialEquivalent: true,
    bundled: false,
    folder: "gelasio",
    files: {
      regular: "Gelasio-Regular.ttf",
      bold: "Gelasio-Bold.ttf",
      italic: "Gelasio-Italic.ttf",
      boldItalic: "Gelasio-BoldItalic.ttf",
    },
  },
  inter: {
    id: "inter",
    uiName: "Inter",
    familyName: "Inter",
    docxName: "Inter",
    hasCommercialEquivalent: false,
    bundled: false,
    folder: "inter",
    files: {
      regular: "Inter-Regular.ttf",
      bold: "Inter-Bold.ttf",
      italic: "Inter-Italic.ttf",
      boldItalic: "Inter-BoldItalic.ttf",
    },
  },
  "source-sans": {
    id: "source-sans",
    uiName: "Source Sans 3",
    familyName: "SourceSans3",
    docxName: "Source Sans 3",
    hasCommercialEquivalent: false,
    bundled: false,
    folder: "source-sans",
    files: {
      regular: "SourceSans3-Regular.ttf",
      bold: "SourceSans3-Bold.ttf",
      italic: "SourceSans3-Italic.ttf",
      boldItalic: "SourceSans3-BoldItalic.ttf",
    },
  },
  "eb-garamond": {
    id: "eb-garamond",
    uiName: "EB Garamond",
    familyName: "EBGaramond",
    docxName: "EB Garamond",
    hasCommercialEquivalent: false,
    bundled: false,
    folder: "eb-garamond",
    files: {
      regular: "EBGaramond-Regular.ttf",
      bold: "EBGaramond-Bold.ttf",
      italic: "EBGaramond-Italic.ttf",
      boldItalic: "EBGaramond-BoldItalic.ttf",
    },
  },
};

export const FONT_LIST: FontMeta[] = Object.values(FONT_METAS);

import React from "react";
import { pdf, type DocumentProps } from "@react-pdf/renderer";
import type { Resume } from "@/lib/schema/resume";
import { registerPdfFont } from "./fonts";
import type { CalibriFiles } from "@/lib/fonts/calibri";
import { ResumeDocument } from "./ResumeDocument";

export async function renderResumePdfBlob(
  resume: Resume,
  fontsBaseUrl: string,
  calibri?: CalibriFiles | null
): Promise<Blob> {
  const fontFamily = registerPdfFont(resume.style.font, fontsBaseUrl, calibri);
  const element = React.createElement(ResumeDocument, { resume, fontFamily });
  return pdf(element as unknown as React.ReactElement<DocumentProps>).toBlob();
}

export async function renderResumePdfBuffer(
  resume: Resume,
  fontsBaseUrl: string,
  calibri?: CalibriFiles | null
): Promise<Uint8Array> {
  const blob = await renderResumePdfBlob(resume, fontsBaseUrl, calibri);
  const arrayBuffer = await blob.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

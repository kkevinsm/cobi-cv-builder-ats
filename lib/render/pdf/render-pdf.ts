import React from "react";
import { pdf, type DocumentProps } from "@react-pdf/renderer";
import type { Resume } from "@/lib/schema/resume";
import { registerPdfFont } from "./fonts";
import { ResumeDocument } from "./ResumeDocument";

export async function renderResumePdfBlob(
  resume: Resume,
  fontsBaseUrl: string
): Promise<Blob> {
  const fontFamily = registerPdfFont(resume.style.font, fontsBaseUrl);
  const element = React.createElement(ResumeDocument, { resume, fontFamily });
  return pdf(element as unknown as React.ReactElement<DocumentProps>).toBlob();
}

export async function renderResumePdfBuffer(
  resume: Resume,
  fontsBaseUrl: string
): Promise<Uint8Array> {
  const blob = await renderResumePdfBlob(resume, fontsBaseUrl);
  const arrayBuffer = await blob.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

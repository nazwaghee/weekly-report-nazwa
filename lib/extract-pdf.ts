import { extractText, getDocumentProxy } from "unpdf";

/**
 * Ekstrak teks dari PDF di sisi server memakai `unpdf` (PDF.js serverless).
 * Tidak membutuhkan Chromium/Puppeteer.
 */
export async function extractPdfText(data: ArrayBuffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const { text } = await extractText(pdf, { mergePages: true });
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

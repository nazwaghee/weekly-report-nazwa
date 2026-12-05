import PDFDocument from "pdfkit";

/**
 * Render Markdown hasil laporan menjadi PDF memakai `pdfkit` (pure JS).
 * Aman untuk serverless Vercel tanpa Puppeteer/Chromium.
 */

const MARGIN = 50;
const PAGE_WIDTH = 595.28; // A4
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const BOTTOM_LIMIT = 50;

interface Segment {
  text: string;
  bold: boolean;
}

function parseInline(text: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), bold: false });
    }
    segments.push({ text: match[1], bold: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), bold: false });
  }

  return segments.filter((segment) => segment.text.length > 0);
}

function ensureSpace(doc: PDFKit.PDFDocument, needed: number) {
  if (doc.y + needed > doc.page.height - BOTTOM_LIMIT) {
    doc.addPage();
  }
}

function writeSegments(
  doc: PDFKit.PDFDocument,
  segments: Segment[],
  options: PDFKit.Mixins.TextOptions,
  size: number,
) {
  if (segments.length === 0) return;
  segments.forEach((segment, index) => {
    doc
      .font(segment.bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(size)
      .fillColor("#1f2937")
      .text(segment.text, {
        ...options,
        continued: index < segments.length - 1,
      });
  });
}

export async function markdownToPdf(
  markdown: string,
  title: string,
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: MARGIN, bottom: BOTTOM_LIMIT, left: MARGIN, right: MARGIN },
    info: {
      Title: title,
      Author: "Weekly Report Generator",
      Creator: "Weekly Report Generator",
    },
  });

  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (line.trim().length === 0) {
      doc.moveDown(0.35);
      continue;
    }

    if (/^\s*---+\s*$/.test(line)) {
      doc.moveDown(0.4);
      const y = doc.y;
      doc
        .moveTo(MARGIN, y)
        .lineTo(MARGIN + CONTENT_WIDTH, y)
        .strokeColor("#d1d5db")
        .lineWidth(0.8)
        .stroke();
      doc.moveDown(0.7);
      continue;
    }

    if (/^#\s+/.test(line)) {
      ensureSpace(doc, 80);
      const text = line.replace(/^#\s+/, "");
      doc.moveDown(0.2);
      writeSegments(
        doc,
        [{ text, bold: true }],
        { width: CONTENT_WIDTH, lineGap: 2 },
        22,
      );
      doc.moveDown(0.5);
      continue;
    }

    if (/^###\s+/.test(line)) {
      ensureSpace(doc, 60);
      const text = line.replace(/^###\s+/, "").replace(/\*\*/g, "");
      doc.moveDown(0.4);
      writeSegments(
        doc,
        [{ text, bold: true }],
        { width: CONTENT_WIDTH, lineGap: 2 },
        13.5,
      );
      doc.moveDown(0.3);
      continue;
    }

    if (/^##\s+/.test(line)) {
      ensureSpace(doc, 60);
      const text = line.replace(/^##\s+/, "").replace(/\*\*/g, "");
      doc.moveDown(0.4);
      writeSegments(
        doc,
        [{ text, bold: true }],
        { width: CONTENT_WIDTH, lineGap: 2 },
        15,
      );
      doc.moveDown(0.3);
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const content = line.replace(/^[-*]\s+/, "");
      const segments = parseInline(content);
      // Prefix bullet ke segmen pertama agar tetap satu paragraf.
      if (segments.length > 0) {
        segments[0] = { ...segments[0], text: `•  ${segments[0].text}` };
      }
      ensureSpace(doc, 40);
      writeSegments(
        doc,
        segments,
        { width: CONTENT_WIDTH - 14, indent: 14, lineGap: 3 },
        11,
      );
      doc.moveDown(0.25);
      continue;
    }

    // Baris bold penuh (mis. **Requirement Gathering**) -> subjudul.
    if (/^\*\*[^*]+\*\*$/.test(line)) {
      ensureSpace(doc, 50);
      doc.moveDown(0.3);
      writeSegments(
        doc,
        [{ text: line.replace(/\*\*/g, ""), bold: true }],
        { width: CONTENT_WIDTH, lineGap: 2 },
        12.5,
      );
      doc.moveDown(0.2);
      continue;
    }

    ensureSpace(doc, 24);
    writeSegments(
      doc,
      parseInline(line),
      { width: CONTENT_WIDTH, lineGap: 3 },
      11,
    );
    doc.moveDown(0.3);
  }

  doc.end();
  return done;
}

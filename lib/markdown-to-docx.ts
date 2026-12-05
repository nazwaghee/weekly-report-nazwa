import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
  type IParagraphOptions,
} from "docx";

interface Segment {
  text: string;
  bold: boolean;
}

/** Pisahkan `**bold**` menjadi segmen TextRun. */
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

  if (segments.length === 0) segments.push({ text: "", bold: false });
  return segments;
}

function inlineRuns(text: string, forceBold = false): TextRun[] {
  return parseInline(text).map(
    (segment) =>
      new TextRun({
        text: segment.text,
        bold: forceBold || segment.bold,
        font: "Calibri",
        size: 22, // 11pt
      }),
  );
}

function headingParagraph(text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel]): Paragraph {
  const isH1 = level === HeadingLevel.HEADING_1;
  return new Paragraph({
    heading: level,
    spacing: { before: isH1 ? 0 : 240, after: isH1 ? 200 : 100 },
    children: parseInline(text).map(
      (segment) =>
        new TextRun({
          text: segment.text,
          bold: true,
          font: "Calibri",
          size: isH1 ? 32 : level === HeadingLevel.HEADING_2 ? 26 : 24,
        }),
    ),
  });
}

export async function markdownToDocx(
  markdown: string,
  title: string,
): Promise<Buffer> {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const children: Paragraph[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (line.trim().length === 0) continue;

    if (/^\s*---+\s*$/.test(line)) {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          border: {
            bottom: { color: "D1D5DB", space: 1, style: "single", size: 6 },
          },
          children: [],
        }),
      );
      continue;
    }

    if (/^#\s+/.test(line)) {
      children.push(headingParagraph(line.replace(/^#\s+/, ""), HeadingLevel.HEADING_1));
      continue;
    }
    if (/^##\s+/.test(line)) {
      children.push(headingParagraph(line.replace(/^##\s+/, ""), HeadingLevel.HEADING_2));
      continue;
    }
    if (/^###\s+/.test(line)) {
      children.push(headingParagraph(line.replace(/^###\s+/, ""), HeadingLevel.HEADING_3));
      continue;
    }
    if (/^####\s+/.test(line)) {
      children.push(headingParagraph(line.replace(/^####\s+/, ""), HeadingLevel.HEADING_4));
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const content = line.replace(/^[-*]\s+/, "");
      const options: IParagraphOptions = {
        bullet: { level: 0 },
        spacing: { after: 80 },
        children: inlineRuns(content),
      };
      children.push(new Paragraph(options));
      continue;
    }

    children.push(
      new Paragraph({
        spacing: { after: 100 },
        children: inlineRuns(line),
      }),
    );
  }

  const doc = new Document({
    creator: "Weekly Report Generator",
    title,
    description: "Draft laporan progress mingguan yang dihasilkan dari MoM.",
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}

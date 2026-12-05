/**
 * Ubah Markdown hasil renderer menjadi plain text untuk unduhan .txt.
 * Struktur heading/bullet dipertahankan; penanda formatting dibuang.
 */
export function markdownToText(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");

  const out: string[] = [];

  for (const rawLine of lines) {
    let line = rawLine;

    // Horizontal rule -> pemisah sederhana.
    if (/^\s*---+\s*$/.test(line)) {
      out.push("");
      out.push("----------------------------------------");
      out.push("");
      continue;
    }

    // Heading: buang tanda #, pertahankan teksnya.
    line = line.replace(/^\s{0,3}#{1,6}\s+/, "");

    // Blockquote.
    line = line.replace(/^\s{0,3}>\s?/, "");

    // Link [teks](url) -> teks (url).
    line = line.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)");

    // Bold / italic / inline code.
    line = line.replace(/\*\*(.+?)\*\*/g, "$1");
    line = line.replace(/__(.+?)__/g, "$1");
    line = line.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2");
    line = line.replace(/(^|[^_])_([^_\n]+)_/g, "$1$2");
    line = line.replace(/`([^`]+)`/g, "$1");

    out.push(line.replace(/[ \t]+$/, ""));
  }

  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .concat("\n");
}

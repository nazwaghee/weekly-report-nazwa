/**
 * Sanity-check exporter PDF & DOCX tanpa memanggil API.
 * Jalankan: npm run test:export
 */
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { markdownToDocx } from "../lib/markdown-to-docx";
import { markdownToPdf } from "../lib/markdown-to-pdf";
import { markdownToText } from "../lib/markdown-to-text";

const markdown = `# [2026] - Week 1 - October

Periode Laporan : 28 September - 02 Oktober 2026

---

# Summary

### **Ongoing & Released Project**

Minggu lalu, project yang berhasil dirilis adalah:

- **Add Quick Post to Search Result**, Menambahkan Quick Post ke Search Result.

**Requirement Gathering**

- **[PTS] Push as Quick Post**, Membuat PRD. **Next Plan**: Submit to Engineer

---

# Highlighted Project

### Project Visit Dubai

Melakukan sync dengan tim KS. **Next Step**: Finalize PRD
`;

const text = markdownToText(markdown);
assert.doesNotMatch(text, /\*\*/);
assert.match(text, /Add Quick Post to Search Result/);

async function main() {
  const pdf = await markdownToPdf(markdown, "[2026] - Week 1 - October");
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  assert.ok(pdf.byteLength > 1000, "PDF terlalu kecil");

  const docx = await markdownToDocx(markdown, "[2026] - Week 1 - October");
  assert.equal(docx.subarray(0, 2).toString("ascii"), "PK");
  assert.ok(docx.byteLength > 1000, "DOCX terlalu kecil");

  const dir = await mkdtemp(path.join(tmpdir(), "weekly-report-export-"));
  await Promise.all([
    writeFile(path.join(dir, "report.txt"), text),
    writeFile(path.join(dir, "report.pdf"), pdf),
    writeFile(path.join(dir, "report.docx"), docx),
  ]);

  console.log("Export OK:", {
    txt: text.length,
    pdf: pdf.byteLength,
    docx: docx.byteLength,
  });
  console.log("File uji ditulis ke:", dir);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

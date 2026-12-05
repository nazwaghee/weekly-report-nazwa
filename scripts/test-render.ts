/**
 * Sanity-check renderer, tanggal, dan text exporter tanpa memanggil API.
 * Jalankan: npm run test:render
 */
import assert from "node:assert/strict";
import {
  buildPeriodInfo,
  formatPeriodLabel,
  mondayOfWeek,
  parseISODate,
} from "../lib/dates";
import { renderReportMarkdown } from "../lib/render";
import { reportContentSchema } from "../lib/schema";
import { markdownToText } from "../lib/markdown-to-text";

const anchor = parseISODate("2026-10-01");
if (!anchor) throw new Error("anchor invalid");

console.log("mondayOfWeek:", mondayOfWeek(anchor).toDateString());
console.log(
  "formatPeriodLabel:",
  formatPeriodLabel(mondayOfWeek(anchor), mondayOfWeek(anchor)),
);

const period = buildPeriodInfo(anchor);
console.log(
  "period:",
  period.title,
  "|",
  period.periodLabel,
  "| week",
  period.weekNumber,
  "|",
  period.startISO,
  period.endISO,
);

const content = reportContentSchema.parse({
  released: [
    {
      name: "Add Quick Post to Search Result",
      description: "Menambahkan Quick Post ke Search Result.",
      nextStep: "",
    },
  ],
  ongoing: [
    {
      name: "User Type & Authorization",
      description: "Mengoptimalkan kategorisasi konten.",
      nextStep: "",
    },
    {
      name: "User Type & Authorization",
      description: "Duplikat harus dihapus.",
      nextStep: "",
    },
  ],
  requirementGathering: [
    {
      name: "[PTS] Push as Quick Post",
      description: "Membuat PRD.",
      nextStep: "Submit to Engineer",
    },
  ],
  research: [
    {
      name: "User Follow Analysis",
      description: "Analisis data fitur follow.",
      nextStep: "Next Step: review hasil",
    },
  ],
  highlighted: [
    {
      name: "Push to Socmed",
      intro: "",
      items: [
        { name: "[PTS] Push as Quick Post", description: "PRD.", nextStep: "" },
      ],
      nextStep: "",
    },
    {
      name: "Project Visit Dubai",
      intro: "Melakukan sync dengan tim KS.",
      items: [],
      nextStep: "Finalize PRD",
    },
  ],
  others: [
    { name: "Download Video Assets", description: "Kick-off meeting.", nextStep: "" },
  ],
});

const md = renderReportMarkdown({ content, period });

assert.match(md, /^# \[2026\] - Week 1 - October/);
assert.match(md, /Periode Laporan : /);
assert.doesNotMatch(md, /Weekly Ticket|Sprint Date|JQL/);
assert.match(md, /# Summary/);
assert.match(md, /# Highlighted Project/);
assert.match(md, /# Others Project/);
assert.match(md, /\*\*Next Plan\*\*: Submit to Engineer/);
assert.match(md, /\*\*Next Step\*\*: review hasil/);

console.log("\n================ OUTPUT ================\n");
console.log(md);

// Section kosong tidak dipaksakan muncul.
const minimal = reportContentSchema.parse({
  released: [],
  ongoing: [
    { name: "Only Ongoing", description: "Masih dikerjakan.", nextStep: "" },
  ],
  requirementGathering: [],
  research: [],
  highlighted: [],
  others: [],
});

const minimalMd = renderReportMarkdown({ content: minimal, period });
assert.match(minimalMd, /# Summary/);
assert.doesNotMatch(minimalMd, /Requirement Gathering|# Research/);
assert.doesNotMatch(minimalMd, /# Highlighted Project|# Others Project/);
assert.doesNotMatch(minimalMd, /berhasil dirilis/);

const plain = markdownToText(md);
assert.doesNotMatch(plain, /\*\*/);
assert.match(plain, /#? ?Summary/);

console.log("\n================ MINIMAL ================\n");
console.log(minimalMd);
console.log("\nSemua pengecekan renderer lulus.");

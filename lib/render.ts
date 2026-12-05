import type { ReportContent, ReportItem, HighlightedProject } from "./schema";
import type { PeriodInfo } from "./dates";

export interface RenderReportOptions {
  content: ReportContent;
  period: PeriodInfo;
}

const TODO = "[TODO: cek detail MoM]";

function cleanText(value: string | undefined | null): string {
  if (!value) return "";
  return value
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanName(value: string | undefined | null): string {
  const name = cleanText(value).replace(/,\s*$/, "").trim();
  return name.length > 0 ? name : TODO;
}

function cleanNextStep(value: string | undefined | null): string {
  let text = cleanText(value);
  if (!text) return "";
  // buang label yang mungkin ikut dikirim model
  text = text.replace(/^next\s+(plan|step)\s*[:\-]?\s*/i, "").trim();
  return text;
}

function renderItem(item: ReportItem, nextLabel?: string): string {
  const name = cleanName(item.name);
  const description = cleanText(item.description) || TODO;
  const nextStep = cleanNextStep(item.nextStep);

  let line = `- **${name}**, ${description}`;
  if (nextStep.length > 0 && nextLabel) line += ` **${nextLabel}**: ${nextStep}`;
  return line;
}

function renderList(items: ReportItem[], nextLabel?: string): string {
  if (!items || items.length === 0) return "";
  return items.map((item) => renderItem(item, nextLabel)).join("\n");
}

function lower(value: string): string {
  return cleanText(value).toLowerCase();
}

/** Hapus duplikasi nama di dalam satu daftar. */
function dedupeItems(items: ReportItem[]): ReportItem[] {
  const seen = new Set<string>();
  const out: ReportItem[] = [];
  for (const item of items) {
    const key = lower(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** Hindari duplikasi nama yang muncul di released sekaligus ongoing. */
function dedupeOngoing(released: ReportItem[], ongoing: ReportItem[]): ReportItem[] {
  const releasedNames = new Set(released.map((i) => lower(i.name)));
  return dedupeItems(ongoing).filter((i) => !releasedNames.has(lower(i.name)));
}

function renderHighlighted(projects: HighlightedProject[]): string {
  if (!projects || projects.length === 0) return "";

  return projects
    .map((project) => {
      const name = cleanName(project.name);
      const intro = cleanText(project.intro);
      const items = project.items ?? [];
      const nextStep = cleanNextStep(project.nextStep);

      const blocks: string[] = [`### ${name}`];

      const paragraphs: string[] = [];
      if (intro.length > 0) paragraphs.push(intro);
      if (items.length > 0) {
        paragraphs.push(items.map((item) => renderItem(item, "Next Step")).join("\n"));
      }

      if (paragraphs.length === 0) {
        paragraphs.push(`- ${TODO}`);
      }

      let body = paragraphs.join("\n\n");

      if (nextStep.length > 0) {
        // Jika hanya satu paragraf (tanpa bullet), tempel Next Step di akhir paragraf.
        if (items.length === 0) {
          body = `${body} **Next Step**: ${nextStep}`;
        } else {
          body = `${body}\n\n**Next Step**: ${nextStep}`;
        }
      }

      blocks.push(body);
      return blocks.join("\n\n");
    })
    .join("\n\n");
}

export function renderReportMarkdown(options: RenderReportOptions): string {
  const { content, period } = options;

  const released = dedupeItems(content.released ?? []);
  const ongoing = dedupeOngoing(released, content.ongoing ?? []);
  const requirementGathering = dedupeItems(content.requirementGathering ?? []);
  const research = dedupeItems(content.research ?? []);
  const highlighted = content.highlighted ?? [];
  const others = dedupeItems(content.others ?? []);

  const sections: string[] = [];

  // Header & periode selalu ada.
  sections.push(`# ${period.title}\n\nPeriode Laporan : ${period.periodLabel}`);

  // Summary (hanya bagian yang punya data).
  const summaryBlocks: string[] = [];

  if (released.length > 0 || ongoing.length > 0) {
    const projectBlocks: string[] = ["### **Ongoing & Released Project**"];

    if (released.length > 0) {
      projectBlocks.push(
        `Minggu lalu, project yang berhasil dirilis adalah:\n\n${renderList(released)}`,
      );
    }
    if (ongoing.length > 0) {
      projectBlocks.push(
        `Adapun project - project yang sedang dalam tahapan development, adalah:\n\n${renderList(ongoing)}`,
      );
    }

    summaryBlocks.push(projectBlocks.join("\n\n"));
  }

  if (requirementGathering.length > 0) {
    summaryBlocks.push(
      `**Requirement Gathering**\n\n${renderList(requirementGathering, "Next Plan")}`,
    );
  }

  if (research.length > 0) {
    summaryBlocks.push(`**Research**\n\n${renderList(research, "Next Step")}`);
  }

  if (summaryBlocks.length > 0) {
    sections.push(`# Summary\n\n${summaryBlocks.join("\n\n")}`);
  }

  const highlightedBody = renderHighlighted(highlighted);
  if (highlightedBody.length > 0) {
    sections.push(`# Highlighted Project\n\n${highlightedBody}`);
  }

  if (others.length > 0) {
    sections.push(`# Others Project\n\n${renderList(others, "Next Step")}`);
  }

  return `${sections.join("\n\n---\n\n")}\n`;
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { generateReportDraft } from "@/lib/ai";
import { buildPeriodInfo, parseISODate, todayISO } from "@/lib/dates";
import { renderReportMarkdown } from "@/lib/render";
import {
  buildInsufficientMomMessage,
  validateMomLocally,
} from "@/lib/mom-validation";
import type { ReportContent } from "@/lib/schema";

export const maxDuration = 60;

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format periode tidak valid.");

const requestSchema = z.object({
  mom: z
    .string()
    .trim()
    .min(30, "MoM terlalu pendek. Isi catatan meeting terlebih dahulu.")
    .max(100_000, "MoM terlalu panjang (maksimal 100.000 karakter)."),
  periodStart: z.union([isoDate, z.literal("")]).optional().default(""),
  periodEnd: z.union([isoDate, z.literal("")]).optional().default(""),
  title: z.string().trim().max(160).optional().default(""),
});

function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function hasAnyContent(content: ReportContent): boolean {
  return (
    content.released.length > 0 ||
    content.ongoing.length > 0 ||
    content.requirementGathering.length > 0 ||
    content.research.length > 0 ||
    content.highlighted.length > 0 ||
    content.others.length > 0
  );
}

export async function POST(request: Request) {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return badRequest(
      "GOOGLE_GENERATIVE_AI_API_KEY belum disetel di environment.",
      500,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return badRequest("Body request harus berupa JSON.");
  }

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Data request tidak valid.";
    return badRequest(message);
  }
  const body = parsed.data;

  // Validasi lokal cepat: kosong / terlalu pendek / hanya simbol.
  const local = validateMomLocally(body.mom);
  if (!local.ok) {
    return badRequest(local.message ?? "MoM tidak valid.", 422);
  }

  const periodStart = body.periodStart ? parseISODate(body.periodStart) : null;
  const periodEnd = body.periodEnd ? parseISODate(body.periodEnd) : null;

  if (body.periodStart && !periodStart) {
    return badRequest("Tanggal awal periode tidak valid.");
  }
  if (body.periodEnd && !periodEnd) {
    return badRequest("Tanggal akhir periode tidak valid.");
  }
  if (periodStart && periodEnd && periodStart.getTime() > periodEnd.getTime()) {
    return badRequest("Tanggal awal periode tidak boleh melewati tanggal akhir.");
  }

  const anchor = periodStart ?? parseISODate(todayISO());
  if (!anchor) return badRequest("Periode laporan tidak valid.");

  const period = buildPeriodInfo(anchor, {
    title: body.title || undefined,
    periodStart,
    periodEnd,
  });

  try {
    const draft = await generateReportDraft({
      mom: body.mom,
      title: period.title,
      periodLabel: period.periodLabel,
    });

    const quality = draft.momQuality;
    const sufficient =
      quality.isRelevant &&
      quality.hasProjectNameOrTopic &&
      (quality.hasProgressOrUpdate || quality.hasStatus);

    if (!sufficient) {
      const derivedMissing: string[] = [];
      if (!quality.hasProjectNameOrTopic) derivedMissing.push("project/topic");
      if (!quality.hasProgressOrUpdate) derivedMissing.push("progress");
      if (!quality.hasStatus && !quality.hasProgressOrUpdate) {
        derivedMissing.push("status");
      }
      const missing =
        quality.missingInfo.length > 0 ? quality.missingInfo : derivedMissing;
      return NextResponse.json(
        {
          error: buildInsufficientMomMessage(missing),
          missingInfo: missing,
          reason: quality.reason,
        },
        { status: 422 },
      );
    }

    if (!hasAnyContent(draft.content)) {
      return NextResponse.json(
        {
          error:
            "Belum bisa generate: tidak ada project/aktivitas yang bisa diringkas dari MoM. Lengkapi detail progress terlebih dahulu.",
        },
        { status: 422 },
      );
    }

    const markdown = renderReportMarkdown({ content: draft.content, period });

    return NextResponse.json({
      markdown,
      title: period.title,
      periodLabel: period.periodLabel,
      startISO: period.startISO,
      endISO: period.endISO,
    });
  } catch (error) {
    console.error("[api/generate] gagal membuat draft:", error);
    const statusCode = (error as { statusCode?: number } | null)?.statusCode;
    if (statusCode === 429 || statusCode === 503) {
      return NextResponse.json(
        {
          error:
            "Model AI sedang sibuk atau kuota sedang penuh. Coba lagi beberapa saat.",
        },
        { status: 503 },
      );
    }
    return NextResponse.json(
      {
        error:
          "Gagal membuat draft. Coba lagi, periksa koneksi ke model, atau periksa MoM.",
      },
      { status: 502 },
    );
  }
}

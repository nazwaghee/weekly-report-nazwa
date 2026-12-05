import { z } from "zod";

/**
 * Satu item laporan: project, fitur, aktivitas, atau poin meeting.
 */
export const reportItemSchema = z.object({
  name: z
    .string()
    .min(1)
    .describe(
      "Nama project, fitur, atau aktivitas. Tulis tanpa markdown dan tanpa koma di akhir.",
    ),
  description: z
    .string()
    .describe(
      "Ringkasan satu kalimat yang jelas. Jika detail di MoM belum lengkap, gunakan penanda [TODO: cek detail MoM].",
    ),
  nextStep: z
    .string()
    .describe(
      "Isi hanya jika MoM menyebut Next Step / Next Plan / tindak lanjut untuk item ini. Jangan sertakan label 'Next Step' atau 'Next Plan'; cukup isi kegiatannya. Jika tidak ada, isi string kosong.",
    ),
});

/**
 * Satu inisiatif utama di bagian Highlighted Project.
 * Boleh berupa paragraf (intro) dan/atau daftar item.
 */
export const highlightedProjectSchema = z.object({
  name: z.string().min(1).describe("Nama project atau inisiatif."),
  intro: z
    .string()
    .describe(
      "Paragraf ringkasan progres. Isi string kosong jika informasi hanya berupa daftar item.",
    ),
  items: z
    .array(reportItemSchema)
    .describe("Daftar update per item di dalam project ini. Boleh kosong."),
  nextStep: z
    .string()
    .describe(
      "Tindak lanjut utama project ini jika disebutkan di MoM. Tanpa label; isi string kosong jika tidak ada.",
    ),
});

/**
 * Konten laporan naratif yang dihasilkan model. Header dan periode dirender
 * terpisah oleh kode agar formatnya konsisten. Section yang tidak punya data
 * dibiarkan kosong dan tidak dipaksakan muncul.
 */
export const reportContentSchema = z.object({
  released: z
    .array(reportItemSchema)
    .describe(
      "Project/fitur yang di MoM dinyatakan sudah dirilis, live, selesai, atau delivered pada periode ini. Kosongkan jika tidak ada.",
    ),
  ongoing: z
    .array(reportItemSchema)
    .describe(
      "Project/fitur yang masih dalam tahap development, design, testing, atau belum selesai. Kosongkan jika tidak ada.",
    ),
  requirementGathering: z
    .array(reportItemSchema)
    .describe(
      "Poin requirement gathering, penyusunan PRD, diskusi kebutuhan, dan statusnya. Kosongkan jika tidak ada.",
    ),
  research: z
    .array(reportItemSchema)
    .describe(
      "Poin riset, ideasi, konsep fitur, analisis data, atau analisis user. Kosongkan jika tidak ada.",
    ),
  highlighted: z
    .array(highlightedProjectSchema)
    .describe(
      "Project atau inisiatif utama yang sedang di-highlight pada periode ini. Kosongkan jika tidak ada.",
    ),
  others: z
    .array(reportItemSchema)
    .describe(
      "Project, fitur, atau aktivitas pendukung lain yang tidak masuk highlighted. Kosongkan jika tidak ada.",
    ),
});

const missingInfoSchema = z.enum(["project/topic", "progress", "status"]);

/**
 * Penilaian model terhadap kualitas MoM. Dipakai untuk menolak generate bila
 * MoM tidak memuat nama project/topik, progress, atau status yang jelas.
 */
export const momQualitySchema = z.object({
  hasProjectNameOrTopic: z
    .boolean()
    .describe("true jika MoM menyebut nama project/topik yang jelas."),
  hasProgressOrUpdate: z
    .boolean()
    .describe(
      "true jika MoM memuat update/progress nyata, bukan hanya daftar nama.",
    ),
  hasStatus: z
    .boolean()
    .describe(
      "true jika ada status jelas (done/released, in progress, testing, ongoing, blocked, not started) atau progress yang menyiratkan status.",
    ),
  isRelevant: z
    .boolean()
    .describe(
      "true jika teks relevan dengan catatan kerja/project, bukan teks acak atau tidak relevan.",
    ),
  missingInfo: z
    .array(missingInfoSchema)
    .describe(
      "Daftar informasi penting yang tidak ada. Kosongkan jika MoM sudah memadai.",
    ),
  reason: z
    .string()
    .describe("Alasan singkat penilaian, tanpa data sensitif."),
});

export const generationResultSchema = z.object({
  momQuality: momQualitySchema,
  content: reportContentSchema,
});

export type ReportItem = z.infer<typeof reportItemSchema>;
export type HighlightedProject = z.infer<typeof highlightedProjectSchema>;
export type ReportContent = z.infer<typeof reportContentSchema>;
export type MomQuality = z.infer<typeof momQualitySchema>;
export type GenerationResult = z.infer<typeof generationResultSchema>;

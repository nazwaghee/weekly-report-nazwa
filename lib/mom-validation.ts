/**
 * Validasi lokal cepat sebelum memanggil model. Ini hanya menangkap kasus
 * jelas seperti MoM kosong, terlalu pendek, atau hanya simbol/acak. Penilaian
 * semantik (nama project/topik, progress, status) dilakukan oleh model.
 */

export interface LocalValidationResult {
  ok: boolean;
  message?: string;
}

const MIN_LENGTH = 30;
const MIN_WORDS = 5;

export function validateMomLocally(mom: string): LocalValidationResult {
  const text = mom.trim();

  if (text.length === 0) {
    return { ok: false, message: "MoM masih kosong. Isi catatan meeting terlebih dahulu." };
  }

  if (text.length < MIN_LENGTH) {
    return {
      ok: false,
      message:
        "MoM terlalu pendek. Tambahkan detail project/topik, progress, dan statusnya.",
    };
  }

  const words = text.split(/\s+/).filter((word) => /[a-zA-Z\u00C0-\u024F]/.test(word));
  if (words.length < MIN_WORDS) {
    return {
      ok: false,
      message:
        "MoM belum memuat catatan yang bisa dibaca. Tulis nama project/topik, progress, dan statusnya.",
    };
  }

  const letters = (text.match(/[a-zA-Z\u00C0-\u024F]/g) ?? []).length;
  const meaningful = letters / text.replace(/\s+/g, "").length;
  if (meaningful < 0.35) {
    return {
      ok: false,
      message:
        "MoM terlihat hanya berisi simbol/angka. Tulis catatan meeting dalam teks yang jelas.",
    };
  }

  return { ok: true };
}

const MISSING_LABELS: Record<string, string> = {
  "project/topic": "nama project/topik",
  progress: "progress/update",
  status: "status",
};

export function formatMissingInfo(missing: string[]): string {
  const labels = missing
    .map((key) => MISSING_LABELS[key] ?? key)
    .filter((label, index, arr) => arr.indexOf(label) === index);
  return labels.join(", ");
}

export function buildInsufficientMomMessage(missing: string[]): string {
  const label = formatMissingInfo(missing);
  if (!label) {
    return "Belum bisa generate: MoM belum memuat informasi project/topik, progress, atau status yang jelas. Lengkapi detail MoM terlebih dahulu.";
  }
  return `Belum bisa generate: MoM belum memuat ${label}. Lengkapi detail MoM terlebih dahulu, lalu coba lagi.`;
}

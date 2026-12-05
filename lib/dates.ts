/**
 * Utilitas tanggal (murni, aman dipakai di server & client).
 * Aturan penamaan minggu: "Week 1" = minggu Senin-Jumat yang memuat tanggal 1,
 * sesuai contoh `[2026] - Week 1 - October`.
 */

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, days: number): Date {
  return new Date(startOfDay(d).getTime() + days * DAY_MS);
}

/** Senin sebagai awal minggu. */
export function mondayOfWeek(d: Date): Date {
  const day = d.getDay(); // 0 = Minggu
  const diff = (day + 6) % 7;
  return addDays(d, -diff);
}

/** Parse "YYYY-MM-DD" sebagai tanggal lokal. Kembalikan null jika tidak valid. */
export function parseISODate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/** "YYYY-MM-DD" lokal (tanpa pergeseran timezone). */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function formatDateId(d: Date): string {
  return `${pad2(d.getDate())} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Label periode: "28 September - 02 Oktober 2026".
 * Tahun pada akhir dihilangkan bila sama; bila beda tahun, tahun ditulis di kedua sisi.
 */
export function formatPeriodLabel(start: Date, end: Date): string {
  const dayMonth = (d: Date) =>
    `${pad2(d.getDate())} ${MONTHS_ID[d.getMonth()]}`;
  const sameYear = start.getFullYear() === end.getFullYear();
  if (sameYear) {
    return `${dayMonth(start)} - ${dayMonth(end)} ${end.getFullYear()}`;
  }
  return `${dayMonth(start)} ${start.getFullYear()} - ${dayMonth(end)} ${end.getFullYear()}`;
}

export interface BuildPeriodOptions {
  /** Override judul penuh, mis. "[2026] - Week 1 - October". */
  title?: string | null;
  /** Override awal periode (tanggal lokal). Default: Senin minggu berjalan. */
  periodStart?: Date | null;
  /** Override akhir periode (tanggal lokal). Default: Jumat minggu berjalan. */
  periodEnd?: Date | null;
}

export interface PeriodInfo {
  title: string;
  weekNumber: number;
  monthNameEn: string;
  monthNameId: string;
  year: number;
  /** Senin pada minggu berjalan. */
  weekStart: Date;
  /** Jumat pada minggu berjalan. */
  weekEnd: Date;
  /** Awal periode laporan (default Senin). */
  periodStart: Date;
  /** Akhir periode laporan (default Jumat). */
  periodEnd: Date;
  /** Label periode, mis. "28 September - 02 Oktober 2026". */
  periodLabel: string;
  startISO: string;
  endISO: string;
}

/**
 * Bangun info periode dari sebuah tanggal jangkar. Default periode adalah
 * Senin-Jumat pada minggu berjalan yang memuat `anchor`.
 */
export function buildPeriodInfo(
  anchor: Date,
  options: BuildPeriodOptions = {},
): PeriodInfo {
  const monday = mondayOfWeek(anchor);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekEnd = addDays(monday, 4); // Jumat

  // Minggu yang memuat tanggal 1 dihitung Week 1 bulan tersebut.
  const firstOfMonthInWeek = weekDates.find((d) => d.getDate() === 1);
  const monthAnchor = firstOfMonthInWeek ?? monday;
  const firstOfTargetMonth = new Date(
    monthAnchor.getFullYear(),
    monthAnchor.getMonth(),
    1,
  );
  const mondayOfFirstWeek = mondayOfWeek(firstOfTargetMonth);
  const weekNumber =
    Math.round((monday.getTime() - mondayOfFirstWeek.getTime()) / (7 * DAY_MS)) +
    1;

  const monthNameEn = MONTHS_EN[monthAnchor.getMonth()];
  const monthNameId = MONTHS_ID[monthAnchor.getMonth()];
  const year = monthAnchor.getFullYear();

  const periodStart = options.periodStart ?? monday;
  const periodEnd = options.periodEnd ?? weekEnd;
  const periodLabel = formatPeriodLabel(periodStart, periodEnd);

  const overrideTitle = options.title?.trim();
  const title =
    overrideTitle && overrideTitle.length > 0
      ? overrideTitle
      : `[${year}] - Week ${weekNumber} - ${monthNameEn}`;

  return {
    title,
    weekNumber,
    monthNameEn,
    monthNameId,
    year,
    weekStart: monday,
    weekEnd,
    periodStart,
    periodEnd,
    periodLabel,
    startISO: toISODate(periodStart),
    endISO: toISODate(periodEnd),
  };
}

/** Sanitasi nama file untuk unduhan, dengan ekstensi opsional. */
export function fileNameFromTitle(title: string, extension = "md"): string {
  const safe = title
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return `${safe || "weekly-report"}.${extension}`;
}

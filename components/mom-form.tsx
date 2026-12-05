"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ReportPreview } from "@/components/report-preview";
import type { GenerateResponse } from "@/components/report-preview";
import { SAMPLE_MOM } from "@/lib/sample-mom";
import { buildPeriodInfo, parseISODate, todayISO } from "@/lib/dates";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

const labelClass = "block text-xs font-semibold uppercase tracking-wide text-slate-500";

const SUPPORTED_FILE = /\.(md|pdf|txt)$/i;

// `useSyncExternalStore`: subscribe noop + server snapshot kosong agar hari ini dirender client-only.
function subscribeNoop(): () => void {
  return () => {};
}
function getServerTodaySnapshot(): string {
  return "";
}

export function MomForm() {
  const [mom, setMom] = useState("");
  const today = useSyncExternalStore(subscribeNoop, todayISO, getServerTodaySnapshot);

  const defaultPeriod = useMemo(() => {
    const anchor = parseISODate(today);
    if (!anchor) return { start: "", end: "" };
    const info = buildPeriodInfo(anchor);
    return { start: info.startISO, end: info.endISO };
  }, [today]);

  const [userStart, setUserStart] = useState<string | null>(null);
  const [userEnd, setUserEnd] = useState<string | null>(null);
  const periodStart = userStart ?? defaultPeriod.start;
  const periodEnd = userEnd ?? defaultPeriod.end;

  const [title, setTitle] = useState("");
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<GenerateResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const periodInvalid = useMemo(() => {
    const start = parseISODate(periodStart);
    const end = parseISODate(periodEnd);
    return !!start && !!end && start.getTime() > end.getTime();
  }, [periodStart, periodEnd]);

  const periodPreview = useMemo(() => {
    const anchor = parseISODate(periodStart) ?? parseISODate(today);
    if (!anchor) return null;
    const start = parseISODate(periodStart);
    const end = parseISODate(periodEnd);
    if (!start || !end || start.getTime() > end.getTime()) return null;
    try {
      return buildPeriodInfo(anchor, {
        title: title.trim() || undefined,
        periodStart: start,
        periodEnd: end,
      });
    } catch {
      return null;
    }
  }, [periodStart, periodEnd, title, today]);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // reset agar bisa memilih file sama lagi
    if (!file) return;

    if (!SUPPORTED_FILE.test(file.name)) {
      setError("Format file tidak didukung. Gunakan .md, .pdf, atau .txt.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      if (/\.pdf$/i.test(file.name)) {
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/extract", { method: "POST", body: form });
        const data: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            (data && typeof data === "object" && "error" in data && typeof data.error === "string"
              ? data.error
              : null) ?? "Gagal membaca PDF.";
          throw new Error(message);
        }
        const text =
          data && typeof data === "object" && "text" in data && typeof data.text === "string"
            ? data.text
            : "";
        if (!text.trim()) throw new Error("Tidak ada teks yang bisa dibaca dari PDF.");
        setMom(text);
      } else {
        const text = await file.text();
        if (!text.trim()) throw new Error("File tidak berisi teks.");
        setMom(text);
      }
      setFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membaca file.");
    } finally {
      setUploading(false);
    }
  }

  function handleLoadSample() {
    setMom(SAMPLE_MOM);
    setFileName("mom-sample.md");
    setError("");
  }

  function handleClear() {
    setMom("");
    setFileName("");
    setError("");
    setResult(null);
  }

  function handleUseCurrentWeek() {
    setUserStart(null);
    setUserEnd(null);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!parseISODate(periodStart) || !parseISODate(periodEnd)) {
      setError("Periode laporan belum lengkap. Isi tanggal awal dan akhir.");
      return;
    }
    if (periodInvalid) {
      setError("Tanggal awal periode tidak boleh melewati tanggal akhir.");
      return;
    }
    if (mom.trim().length === 0) {
      setError("Isi MoM terlebih dahulu.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mom,
          periodStart,
          periodEnd,
          title: title.trim(),
        }),
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          (data && typeof data === "object" && "error" in data && typeof data.error === "string"
            ? data.error
            : null) ?? "Gagal membuat draft. Coba lagi.";
        throw new Error(message);
      }
      setResult(data as GenerateResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat draft. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">Input MoM</h2>
          <p className="mt-1 text-sm text-slate-500">
            MoM adalah satu-satunya sumber kebenaran. Apa pun yang tidak ada di
            MoM tidak akan dikarang.
          </p>
        </div>

        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2.5 text-xs leading-5 text-indigo-900">
          <span className="font-semibold">Tips:</span> masukkan MoM{" "}
          <strong>secara rinci</strong> (nama project/topik, progress, dan
          status). Semakin lengkap detailnya, semakin akurat weekly report yang
          dihasilkan.
        </div>

        {/* Sumber MoM */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className={labelClass}>1. Sumber MoM</span>
            <span className="text-xs text-slate-400">{mom.length.toLocaleString("id-ID")} karakter</span>
          </div>

          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800">Upload file MoM</p>
                <p className="text-xs text-slate-500">
                  Format yang didukung hanya <strong>.md</strong>,{" "}
                  <strong>.pdf</strong>, dan <strong>.txt</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploading ? "Membaca file..." : "Pilih file"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.pdf,.txt,text/markdown,application/pdf,text/plain"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
            {fileName && (
              <p className="mt-2 truncate text-xs text-slate-500">
                File terpilih: <span className="font-medium text-slate-700">{fileName}</span>
              </p>
            )}
          </div>

          <label htmlFor="mom" className="sr-only">
            Isi MoM
          </label>
          <textarea
            id="mom"
            value={mom}
            onChange={(e) => setMom(e.target.value)}
            rows={12}
            spellCheck={false}
            placeholder={"Tempel catatan MoM di sini...\n\nContoh:\n- Add Quick Post to Search Result sudah rilis...\n- User Type & Authorization masih development...\n- Next Step: ..."}
            className={`${inputClass} resize-y font-mono text-[13px]`}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              Muat contoh MoM
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              Bersihkan
            </button>
          </div>
        </section>

        {/* Periode */}
        <section className="flex flex-col gap-3 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={labelClass}>2. Periode laporan</span>
            <button
              type="button"
              onClick={handleUseCurrentWeek}
              className="text-xs font-medium text-indigo-600 transition hover:text-indigo-500"
            >
              Gunakan minggu berjalan
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="periodStart" className="mb-1 block text-xs font-medium text-slate-600">
                Awal periode
              </label>
              <input
                id="periodStart"
                type="date"
                value={periodStart}
                onChange={(e) => setUserStart(e.target.value)}
                suppressHydrationWarning
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="periodEnd" className="mb-1 block text-xs font-medium text-slate-600">
                Akhir periode
              </label>
              <input
                id="periodEnd"
                type="date"
                value={periodEnd}
                onChange={(e) => setUserEnd(e.target.value)}
                suppressHydrationWarning
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="title" className="mb-1 block text-xs font-medium text-slate-600">
              Judul laporan (opsional)
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={periodPreview?.title ?? "[2026] - Week 1 - October"}
              className={inputClass}
            />
          </div>

          <p className="text-xs leading-5 text-slate-500">
            Default periode adalah <strong>minggu berjalan (Senin-Jumat)</strong>.
            Ubah tanggal bila perlu; judul dan isi laporan akan mengikuti
            periode tersebut.
          </p>

          {periodPreview && (
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-xs text-slate-700">
              <div className="font-medium text-indigo-700">Pratinjau periode</div>
              <div className="mt-1">
                <span className="text-slate-500">Judul:</span> {periodPreview.title}
              </div>
              <div>
                <span className="text-slate-500">Periode laporan:</span>{" "}
                {periodPreview.periodLabel}
              </div>
            </div>
          )}
          {periodInvalid && (
            <p className="text-xs font-medium text-rose-600">
              Tanggal awal periode tidak boleh melewati tanggal akhir.
            </p>
          )}
        </section>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || uploading || periodInvalid}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              Menyusun draft...
            </>
          ) : (
            <>Generate draft</>
          )}
        </button>
      </form>

      <ReportPreview result={result} loading={loading} />
    </div>
  );
}

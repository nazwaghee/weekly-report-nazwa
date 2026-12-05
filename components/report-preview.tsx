"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { fileNameFromTitle } from "@/lib/dates";

export interface GenerateResponse {
  markdown: string;
  title: string;
  periodLabel: string;
  startISO: string;
  endISO: string;
}

interface ReportPreviewProps {
  result: GenerateResponse | null;
  loading: boolean;
}

type Tab = "preview" | "markdown";
type ExportFormat = "md" | "txt" | "pdf" | "docx";

const FORMATS: ExportFormat[] = ["md", "txt", "pdf", "docx"];

export function ReportPreview({ result, loading }: ReportPreviewProps) {
  const [tab, setTab] = useState<Tab>("preview");
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState<ExportFormat | null>(null);
  const [downloadError, setDownloadError] = useState("");

  async function handleCopy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // abaikan: user masih bisa copy manual dari tab Markdown
    }
  }

  async function handleDownload(format: ExportFormat) {
    if (!result) return;
    setDownloading(format);
    setDownloadError("");
    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          markdown: result.markdown,
          title: result.title,
          format,
        }),
      });

      if (!response.ok) {
        const data: unknown = await response.json().catch(() => null);
        const message =
          (data && typeof data === "object" && "error" in data && typeof data.error === "string"
            ? data.error
            : null) ?? `Gagal mengunduh .${format}.`;
        throw new Error(message);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileNameFromTitle(result.title, format);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : `Gagal mengunduh .${format}.`,
      );
    } finally {
      setDownloading(null);
    }
  }

  return (
    <section className="flex min-h-[420px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Hasil draft</h2>
          {result ? (
            <p className="mt-1 truncate text-xs text-slate-500">
              {result.title}
              {result.periodLabel ? ` · ${result.periodLabel}` : ""}
            </p>
          ) : (
            <p className="mt-1 text-sm text-slate-500">
              Hasil akan muncul di sini setelah generate.
            </p>
          )}
        </div>
        {result && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {copied ? "Tersalin" : "Copy"}
          </button>
        )}
      </div>

      {result && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Download:</span>
          {FORMATS.map((format) => (
            <button
              key={format}
              type="button"
              onClick={() => handleDownload(format)}
              disabled={downloading !== null}
              className="inline-flex items-center rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {downloading === format ? "Menyiapkan..." : `.${format}`}
            </button>
          ))}
        </div>
      )}

      {downloadError && (
        <p className="mt-2 text-xs font-medium text-rose-600">{downloadError}</p>
      )}

      <div className="mt-4 flex-1">
        {loading ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
            <p className="text-sm text-slate-500">Menyusun draft dari MoM...</p>
          </div>
        ) : !result ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 text-center">
            <p className="text-sm font-medium text-slate-600">Belum ada hasil</p>
            <p className="max-w-sm text-xs leading-5 text-slate-500">
              Isi MoM, atur periode, lalu klik <strong>Generate draft</strong>.
              Draft bisa dilihat sebagai preview atau Markdown, lalu diunduh
              sebagai <strong>.md</strong>, <strong>.txt</strong>,{" "}
              <strong>.pdf</strong>, atau <strong>.docx</strong>.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-3 flex gap-1 rounded-lg bg-slate-100 p-1">
              <TabButton active={tab === "preview"} onClick={() => setTab("preview")}>
                Preview
              </TabButton>
              <TabButton active={tab === "markdown"} onClick={() => setTab("markdown")}>
                Markdown
              </TabButton>
            </div>

            {tab === "preview" ? (
              <div className="prose prose-slate max-w-none rounded-xl border border-slate-200 bg-white px-5 py-4 prose-headings:tracking-tight prose-h1:text-2xl prose-h1:text-slate-900 prose-a:break-words">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.markdown}</ReactMarkdown>
              </div>
            ) : (
              <pre className="max-h-[560px] overflow-auto rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[12.5px] leading-5 text-slate-800">
                <code>{result.markdown}</code>
              </pre>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "bg-white text-slate-900 shadow-sm"
          : "text-slate-500 hover:text-slate-700"
      }`}
    >
      {children}
    </button>
  );
}

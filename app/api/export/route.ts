import { NextResponse } from "next/server";
import { z } from "zod";
import { fileNameFromTitle } from "@/lib/dates";
import { markdownToText } from "@/lib/markdown-to-text";
import { markdownToPdf } from "@/lib/markdown-to-pdf";
import { markdownToDocx } from "@/lib/markdown-to-docx";

export const maxDuration = 60;

const requestSchema = z.object({
  markdown: z
    .string()
    .min(1, "Draft masih kosong.")
    .max(200_000, "Draft terlalu panjang."),
  title: z.string().trim().max(200).optional().default("Weekly Report"),
  format: z.enum(["md", "txt", "pdf", "docx"]),
});

const MIME: Record<z.infer<typeof requestSchema>["format"], string> = {
  md: "text/markdown; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return badRequest("Body request harus berupa JSON.");
  }

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Data export tidak valid.");
  }
  const { markdown, title, format } = parsed.data;

  try {
    let data: Uint8Array;

    switch (format) {
      case "md":
        data = new TextEncoder().encode(markdown);
        break;
      case "txt":
        data = new TextEncoder().encode(markdownToText(markdown));
        break;
      case "pdf":
        data = new Uint8Array(await markdownToPdf(markdown, title));
        break;
      case "docx":
        data = new Uint8Array(await markdownToDocx(markdown, title));
        break;
    }

    const filename = fileNameFromTitle(title, format);
    const asciiName = filename.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");

    // Salin ke ArrayBuffer agar tipe BodyInit aman di semua runtime.
    const body = new ArrayBuffer(data.byteLength);
    new Uint8Array(body).set(data);

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": MIME[format],
        "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Content-Length": String(data.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`[api/export] gagal membuat ${format}:`, error);
    return NextResponse.json(
      { error: `Gagal membuat file .${format}. Coba lagi.` },
      { status: 500 },
    );
  }
}

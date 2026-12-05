import { NextResponse } from "next/server";
import { extractPdfText } from "@/lib/extract-pdf";

export const maxDuration = 30;

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest("Request harus berupa multipart/form-data.");
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return badRequest("File tidak ditemukan pada request.");
  }

  if (file.size === 0) {
    return badRequest("File kosong.");
  }
  if (file.size > MAX_BYTES) {
    return badRequest("Ukuran file terlalu besar (maksimal 10 MB).", 413);
  }

  const name = file.name.toLowerCase();
  const isMarkdown = /\.(md|markdown|txt)$/.test(name);
  const isPdf = /\.pdf$/.test(name);

  if (!isMarkdown && !isPdf) {
    return badRequest(
      "Format file tidak didukung. Gunakan .md, .pdf, atau .txt.",
      415,
    );
  }

  try {
    let text = "";

    if (isPdf) {
      text = await extractPdfText(await file.arrayBuffer());
    } else {
      text = (await file.text()).replace(/\r\n/g, "\n").trim();
    }

    if (text.trim().length === 0) {
      return badRequest(
        isPdf
          ? "Tidak ada teks yang bisa dibaca dari PDF. Pastikan PDF berisi teks (bukan hasil scan), atau paste MoM secara manual."
          : "File tidak berisi teks.",
        422,
      );
    }

    return NextResponse.json({ text, fileName: file.name });
  } catch (error) {
    console.error("[api/extract] gagal mengekstrak file:", error);
    return badRequest(
      "Gagal membaca file. Coba file lain atau paste isi MoM secara manual.",
      422,
    );
  }
}

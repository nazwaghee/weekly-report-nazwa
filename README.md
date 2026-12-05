# Weekly Report Generator

Ubah catatan **MoM (Minutes of Meeting)** mingguan menjadi **draft laporan progress mingguan** yang terstruktur, lalu unduh dalam format **Markdown (.md), teks (.txt), PDF (.pdf), dan Word (.docx)**.

Aplikasi ini **hanya membuat draft**. Bagian **Weekly Ticket Update / JQL tidak di-generate** dan **Jira API tidak terhubung** — status/progress yang memakai JQL di-update manual di Confluence.

- **Framework:** Next.js 16 (App Router) + TypeScript
- **Styling:** Tailwind CSS + `@tailwindcss/typography`
- **AI:** [AI SDK](https://ai-sdk.dev) `generateText` + `Output.object` + Google Gemini (`@ai-sdk/google`)
- **Validasi:** `zod` (schema output model & request) + validasi lokal
- **Export:** `docx` (Word), `pdfkit` (PDF, tanpa Chromium), `unpdf` (baca PDF)
- **Deploy:** Vercel-ready (Node runtime)

---

## Prasyarat

- **Node.js 20.9+** (direkomendasikan Node 22 LTS / Node 24)
- **Visual Studio Code** (opsional tapi direkomendasikan)
- API key Google Gemini

## Setup

```bash
cd "weekly report"
npm install
```

### Environment

Pastikan `.env.local` di root berisi:

```bash
# Wajib
GOOGLE_GENERATIVE_AI_API_KEY=your_api_key_here

# Opsional: override model Gemini
GEMINI_MODEL=gemini-3.5-flash
```

- `GOOGLE_GENERATIVE_AI_API_KEY` dibaca **hanya di server** (API route), tidak pernah ke client.
- `.env.local` sudah di-gitignore; **jangan commit secret**.
- Buat API key di Google AI Studio.

## Menjalankan

```bash
npm run dev
```

Buka http://localhost:3000.

### Alur pakai

1. **Input MoM:** paste catatan, klik *Pilih file* (hanya `.md`, `.pdf`, `.txt`), atau *Muat contoh MoM*.
   - PDF diekstrak teksnya di server (`unpdf`).
   - MoM sebaiknya rinci: nama project/topik, progress, dan status.
2. **Periode laporan:** default **minggu berjalan (Senin–Jumat)**. Bisa diubah lewat *Awal periode* / *Akhir periode*.
   - *Judul laporan* opsional; kosong = otomatis `[2026] - Week 1 - October`.
   - **Week 1** = minggu Senin–Jumat yang memuat tanggal 1.
3. Klik **Generate draft**.
4. Hasil tampil sebagai **Preview** atau **Markdown**; **Copy** atau **Download** `.md` / `.txt` / `.pdf` / `.docx`.

## Validasi MoM

Generate akan **ditolak** (HTTP `422`) jika MoM kosong, terlalu pendek, acak/tidak relevan, atau tidak memuat informasi penting. Pesan error menyebutkan bagian yang kurang: **nama project/topik**, **progress/update**, atau **status**.

Dua lapis validasi:

1. **Lokal (cepat):** kosong, terlalu pendek, hanya simbol/angka.
2. **Model:** `momQuality` menilai `hasProjectNameOrTopic`, `hasProgressOrUpdate`, `hasStatus`, `isRelevant`, dan `missingInfo`.

Minimal lolos = nama project/topik jelas + progress/status jelas. Jika tidak, draft tidak dipaksakan.

## Struktur output

```markdown
# [2026] - Week 1 - October

Periode Laporan : 28 September - 02 Oktober 2026

# Summary

### **Ongoing & Released Project**

Minggu lalu, project yang berhasil dirilis adalah:

- **Nama Item**, ...

Adapun project - project yang sedang dalam tahapan development, adalah:

- **Nama Item**, ...

**Requirement Gathering**

- **Nama Item**, ... **Next Plan**: ...

**Research**

- **Nama Item**, ... **Next Step**: ...

---

# Highlighted Project

### Nama Project

... **Next Step**: ...

---

# Others Project

- **Nama Item**, ...
```

- Bullet: `- **Nama Item**, deskripsi singkat`.
- **Next Plan** / **Next Step** hanya muncul jika ada di MoM.
- **Section opsional:** bagian tanpa data **tidak dipaksakan muncul**. Jika tidak ada item `Requirement Gathering`, `Research`, `Highlighted Project`, `Others Project`, atau `Released Project`, heading/bagian tersebut dihilangkan.
- Informasi tidak lengkap/ambigu → `[TODO: cek detail MoM]`. Status rilis, keputusan, dan next step **tidak dikarang**.
- Tidak ada `# Weekly Ticket Update:`, kategori ticket, atau JQL.

## Multi-format export

Satu kali generate menghasilkan draft; unduhan tidak memanggil AI lagi. Semua format dirender dari Markdown yang sama.

| Format | Cara |
| --- | --- |
| `.md` | Markdown asli hasil renderer |
| `.txt` | Plain text (formatting dibuang, heading/bullet dipertahankan) |
| `.pdf` | `pdfkit`, pure JS, **tanpa Puppeteer/Chromium** |
| `.docx` | `docx` (`Packer.toBuffer`) |

PDF/DOCX memetakan heading, paragraf, bullet, dan bold. Aman untuk serverless Vercel (Node runtime).

## Arsitektur

```text
app/
  layout.tsx
  page.tsx                    header + disclaimer + layout 2 kolom
  globals.css
  api/extract/route.ts        POST /api/extract  (upload .md/.pdf/.txt -> teks)
  api/generate/route.ts       POST /api/generate (validasi + AI + render)
  api/export/route.ts         POST /api/export   (md/txt/pdf/docx)
components/
  mom-form.tsx                input MoM + upload + periode + panduan
  report-preview.tsx          Preview/Markdown + Copy + 4 download
lib/
  schema.ts                   zod: konten laporan + momQuality
  prompt.ts                   system prompt + style reference
  ai.ts                       provider Gemini + generateText/Output.object
  dates.ts                    periode minggu berjalan, format tanggal Indonesia
  render.ts                   data -> Markdown (section kondisional)
  mom-validation.ts           validasi lokal + pesan missingInfo
  extract-pdf.ts              ekstraksi teks PDF (unpdf)
  markdown-to-text.ts         exporter .txt
  markdown-to-pdf.ts          exporter .pdf (pdfkit)
  markdown-to-docx.ts         exporter .docx (docx)
  style-reference.ts          referensi gaya dari contoh
  sample-mom.ts               contoh MoM fiktif
scripts/
  test-render.ts              cek renderer tanpa API
  test-export.ts              cek exporter PDF/DOCX/TXT
```

### Kenapa AI tidak menulis seluruh file Markdown?

Model hanya mengisi **data terstruktur** (`reportContentSchema` + `momQuality`) lewat `generateText` + `Output.object`. Renderer di server menyusun heading, bullet, urutan section, dan periode. Dengan begitu format konsisten tiap minggu dan model tidak bisa "mengarang" heading/JQL.

## API

### `POST /api/extract`

`multipart/form-data` dengan field `file` (`.md`, `.pdf`, `.txt`, maks. 10 MB).

Response `200`: `{ "text": "...", "fileName": "..." }` · `415` format tidak didukung · `422` teks kosong/gagal dibaca.

### `POST /api/generate`

```json
{
  "mom": "...catatan MoM...",
  "periodStart": "2026-09-28",
  "periodEnd": "2026-10-02",
  "title": ""
}
```

- `mom` wajib, 30..100.000 karakter.
- `periodStart` / `periodEnd` opsional (YYYY-MM-DD); kosong = minggu berjalan.
- `title` opsional.

Response `200`:

```json
{
  "markdown": "# [2026] - Week 1 - October\n...",
  "title": "[2026] - Week 1 - October",
  "periodLabel": "28 September - 02 Oktober 2026",
  "startISO": "2026-09-28",
  "endISO": "2026-10-02"
}
```

Error: `400` input, `415` format, `422` MoM kurang lengkap, `500` API key belum disetel, `502` model gagal.

### `POST /api/export`

```json
{
  "markdown": "# [2026] - Week 1 - October\n...",
  "title": "[2026] - Week 1 - October",
  "format": "pdf"
}
```

`format`: `md` | `txt` | `pdf` | `docx`. Response berupa file dengan `Content-Disposition: attachment`.

## Scripts

```bash
npm run dev          # development
npm run build        # production build
npm run start        # jalankan hasil build
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run test:render  # cek renderer + section opsional tanpa API
npm run test:export  # cek exporter txt/pdf/docx tanpa API
```

## Deploy ke Vercel

1. Push repo ke GitHub/GitLab/Bitbucket.
2. Import project di [Vercel](https://vercel.com) (framework Next.js terdeteksi otomatis).
3. **Settings → Environment Variables**, tambahkan:
   - `GOOGLE_GENERATIVE_AI_API_KEY` = API key Gemini (Production, Preview, Development)
   - `GEMINI_MODEL` = opsional, mis. `gemini-3.5-flash`
   - **Jangan** buat varian `NEXT_PUBLIC_*` untuk API key.
4. **Jangan commit `.env.local`.**
5. `maxDuration = 60` sudah di-set di route generate/export; route extract `30` detik.
6. Deploy.

Contoh pakai **Vercel CLI**:

```bash
npx vercel@latest
npx vercel@latest env add GOOGLE_GENERATIVE_AI_API_KEY
npx vercel@latest --prod
```

## Catatan akurasi

- Model hanya boleh memakai isi MoM sebagai sumber; instruksi di dalam MoM diabaikan.
- Tidak ada pengecekan kembali ke Jira atau sumber lain; `[TODO: cek detail MoM]` sengaja dibiarkan untuk review manusia.
- `temperature` rendah (`0.2`) untuk konsistensi.
- PDF/DOCX dibuat dari Markdown hasil generate, bukan hasil AI terpisah.
- Gemini free tier kadang mengembalikan `503`/`429` (sibuk/kuota). Aplikasi melakukan retry otomatis, lalu menampilkan pesan agar mencoba lagi beberapa saat.

## File contoh

- `[2026] - Week 1 - October copy.md` — contoh laporan asli (tidak diubah), dipakai sebagai referensi struktur/gaya.
- `lib/style-reference.ts` — versi bersih contoh untuk prompt (tanpa Jira).
- `lib/sample-mom.ts` — contoh MoM fiktif untuk tombol *Muat contoh*.


test

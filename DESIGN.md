# DESIGN: Cobi - CV Builder

> Pasangan dari [PRD.md](PRD.md). Dokumen ini menjelaskan tampilan aplikasi (UI), tampilan CV (dokumen), arsitektur, dan skema data.

## 1. Prinsip

1. **CV yang dihasilkan polos dan bisa dibaca mesin.** Satu kolom, teks asli, tanpa ikon, tanpa tabel layout. Keindahan datang dari tipografi dan jarak.
2. **Aplikasi modern minimalis.** Satu warna utama (navy), banyak ruang kosong, garis tipis, sedikit bayangan. Satu efek dekoratif saja: navbar glassmorphism.
3. **Satu sumber kebenaran.** Model dokumen yang sama menghasilkan preview, PDF, dan DOCX.

## 2. Token warna

Primary navy. Nilai dalam hex; diterapkan sebagai CSS variable di `@theme` Tailwind 4.

| Token | Light | Dark | Catatan |
|---|---|---|---|
| `--primary` | `#1E3A6E` | `#7FA6E8` | tombol utama, link, fokus. Di dark mode dipakai versi terang agar kontras |
| `--primary-hover` | `#16305C` | `#9BBBF0` | |
| `--primary-fg` | `#FFFFFF` | `#0B1424` | teks di atas tombol utama |
| `--primary-soft` | `#E8EEF8` | `#16233D` | latar item terpilih, badge |
| `--bg` | `#F7F8FA` | `#0B1220` | latar aplikasi |
| `--surface` | `#FFFFFF` | `#121B2D` | kartu, panel |
| `--surface-2` | `#F1F3F7` | `#1A2438` | input, area seret |
| `--border` | `#E2E6EE` | `#24304A` | |
| `--text` | `#0F172A` | `#E6EAF2` | |
| `--text-muted` | `#5B6475` | `#9AA4B8` | |
| `--danger` | `#B42318` | `#F97066` | |
| `--warning` | `#B54708` | `#FDB022` | |
| `--success` | `#067647` | `#47CD89` | |

Skala navy lengkap (untuk ilustrasi, chart, state): `navy-50 #EEF2F9`, `100 #D5DFF0`, `200 #ABBFE1`, `300 #7FA6E8`, `400 #4E79C2`, `500 #2F5BA3`, `600 #24488A`, `700 #1E3A6E`, `800 #16305C`, `900 #0F2245`, `950 #0A1630`.

Semua pasangan teks dan latar harus lolos kontras WCAG AA (4,5:1 untuk teks normal). Cek ulang bila mengubah token.

## 3. Tipografi UI

- Font UI: **Inter** (variable), fallback `system-ui`.
- Skala: 12 / 13 / 14 (default) / 16 / 20 / 24 px. Berat 400, 500, 600.
- Angka di kontrol ukuran memakai `font-variant-numeric: tabular-nums`.

Font UI terpisah dari font CV (§7).

## 4. Layout aplikasi

```
┌──────────────────────────────────────────────────────────────┐
│ Navbar (glass, sticky, 56px)                                 │
│ [Logo] [Nama CV ▾]      [Impor] [ATS 3] [AI] [Unduh ▾] [☾]   │
├────────────────────────────┬─┬───────────────────────────────┤
│ Panel kiri (form)          │┃│ Panel kanan (preview)          │
│ min 380px, default 44%     │┃│ latar --surface-2              │
│                            │┃│ ┌─────────────┐  zoom ▾       │
│ ▸ Header                   │┃│ │  halaman 1  │  2 halaman     │
│ ⋮⋮ Work Experience   👁 ⋯  │┃│ │  (putih)    │                │
│ ⋮⋮ Education         👁 ⋯  │┃│ └─────────────┘                │
│ ⋮⋮ Skills, Achiev... 👁 ⋯  │┃│ ┌─────────────┐                │
│ [+ Tambah section]         │┃│ │  halaman 2  │                │
│ ▸ Gaya & tata letak        │┃│ └─────────────┘                │
└────────────────────────────┴─┴───────────────────────────────┘
```

- Pembatas tengah bisa digeser (min 380 px untuk form, min 420 px untuk preview). Posisi disimpan.
- Panel kiri dan kanan scroll masing-masing.
- Layar < 1024 px: navbar tetap, di bawahnya tab segmented "Edit | Preview".
- Tombol "Unduh" berupa menu: PDF, DOCX.

### 4.1 Navbar glassmorphism

```css
.navbar {
  position: sticky; top: 0; z-index: 40; height: 56px;
  background: color-mix(in oklab, var(--surface) 70%, transparent);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  border-bottom: 1px solid color-mix(in oklab, var(--border) 70%, transparent);
}
@supports not (backdrop-filter: blur(1px)) {
  .navbar { background: var(--surface); }
}
@media (prefers-reduced-transparency: reduce) {
  .navbar { background: var(--surface); backdrop-filter: none; }
}
```

Agar efek kaca terlihat, konten di bawah navbar harus bisa lewat di belakangnya (panel scroll di bawah navbar, bukan dipotong tepat di bawahnya).

## 5. Komponen

| Komponen | Perilaku |
|---|---|
| `SectionCard` | handle seret `⋮⋮`, judul yang bisa diedit inline (klik atau Enter), toggle tampil/sembunyi, menu ⋯ (duplikasi, hapus), bisa dilipat |
| `BlockEditor` | form sesuai jenis blok; handle seret per blok; tombol tambah blok dengan pilihan jenis |
| `EntryForm` | title, organization, location, tanggal mulai/selesai (month picker), checkbox "Masih berlangsung", subtitle, daftar bullet |
| `BulletList` | Enter menambah bullet baru, Backspace di bullet kosong menghapusnya, bisa diseret |
| `LabeledLineRow` | input label + input isi + toggle bullet |
| `StylePanel` | font (dropdown dengan pratinjau nama font), ukuran (stepper), perataan (segmented: kiri / justify), spasi, margin, kertas, format tanggal |
| `PreviewPane` | canvas halaman PDF, zoom, indikator jumlah halaman, status "Merender..." |
| `ImportDialog` | dropzone, progres ekstraksi/OCR per halaman, layar tinjau dua kolom, tombol "Buat CV dari hasil ini" |
| `AiSettingsDialog` | pilih provider, input key (type password, tombol tampilkan), checkbox "Ingat di perangkat ini", tombol "Tes koneksi", pilih model |
| `AtsPanel` | daftar peringatan dengan ikon tingkat; klik untuk fokus ke kolom |
| `ThemeToggle` | ikon matahari/bulan, `aria-label` sesuai aksi |

### 5.1 Drag and drop

- `@dnd-kit/sortable` dengan `KeyboardSensor` (Space untuk angkat, panah untuk pindah, Space untuk taruh, Esc untuk batal) dan pengumuman screen reader dalam bahasa UI.
- Saat diseret: kartu terangkat (shadow `md`), placeholder bergaris putus-putus `--primary`.
- Tiga level: section, blok di dalam section, bullet di dalam entri. Blok tidak bisa dipindah antar section di MVP.

### 5.2 State dan umpan balik

- Hover: latar `--surface-2`. Fokus: ring 2 px `--primary` dengan offset 2 px.
- Status simpan di navbar: "Tersimpan" / "Menyimpan...".
- Hapus section menampilkan toast "Section dihapus · Urungkan" selama 6 detik.
- Animasi 150-200 ms, `ease-out`; dimatikan saat `prefers-reduced-motion`.

## 6. Skema data

```ts
type Resume = {
  schemaVersion: 1;
  id: string;
  name: string;               // nama varian, misalnya "SWE 2026"
  updatedAt: string;          // ISO
  header: {
    fullName: string;
    headline?: string;
    location?: string;
    phone?: string;
    email?: string;
    links: { label?: string; url: string }[];   // ditampilkan sebagai teks URL
  };
  style: {
    font: FontId;             // §7
    bodySize: number;         // pt
    nameSize: number;
    headingSize: number;
    align: "left" | "justify";
    lineHeight: number;
    marginIn: number;
    paper: "A4" | "LETTER";
    dateFormat: "MMM YYYY" | "MM/YYYY" | "MMMM YYYY";
    locale: "en" | "id";
    headingCase: "upper" | "title";
  };
  sections: Section[];
};

type Section = { id: string; title: string; visible: boolean; blocks: Block[] };

type Block =
  | { id: string; type: "paragraph"; text: string }
  | { id: string; type: "bullet"; text: string }
  | { id: string; type: "subheading"; text: string }
  | { id: string; type: "labeledLine"; label: string; value: string; bulleted: boolean }
  | {
      id: string; type: "entry";
      title: string; organization?: string; location?: string;
      start?: string; end?: string; current: boolean;  // "YYYY-MM"
      subtitle?: string;
      bullets: { id: string; text: string }[];
    };
```

- Teks inline mendukung **tebal** dan *miring* dengan sintaks Markdown minimal (`**`, `*`) saja. Tidak ada HTML.
- Section template = `title` default + blok awal. Contoh "Skills" berisi beberapa `labeledLine` dengan `bulleted: true`.
- Fixture `fixtures/kevin-v13-swe.json` (isi CV v13-swe) dan `fixtures/skills-achievements.json` (contoh PRD §6.3) dipakai di test.

## 7. Font CV

Font komersial tidak boleh dibundel. Aplikasi membundel padanan berlisensi terbuka dengan metrik yang sama, lalu menulis nama font asli di DOCX supaya Word memakai font yang terpasang di komputer pengguna.

| ID | Nama di UI | File yang dibundel (PDF/preview) | Nama font di DOCX | Lisensi |
|---|---|---|---|---|
| `calibri` | Calibri | tidak dibundel; dimuat dari perangkat pengguna | Calibri | komersial (Microsoft) |
| `arimo` | Arial (Arimo) | Arimo | Arial | OFL |
| `tinos` | Times New Roman (Tinos) | Tinos | Times New Roman | OFL |
| `caladea` | Cambria (Caladea) | Caladea | Cambria | OFL |
| `gelasio` | Georgia (Gelasio) | Gelasio | Georgia | OFL |
| `inter` | Inter | Inter | Inter | OFL |
| `source-sans` | Source Sans 3 | Source Sans 3 | Source Sans 3 | OFL |
| `eb-garamond` | EB Garamond | EB Garamond | EB Garamond | OFL |

**Default: `calibri`.** Calibri berlisensi Microsoft sehingga tidak ikut aplikasi: pengguna memuatnya dari perangkatnya (Local Font Access API di Chromium, atau memilih `Calibri.ttf`, `Calibrib.ttf`, `Calibrii.ttf`, `Calibriz.ttf`), file disimpan di IndexedDB peramban dan disematkan ke PDF. Sebelum dimuat, PDF dan preview memakai Arimo dan UI menampilkan pemberitahuan. Alasannya:
- Bagi ATS dan parser AI, yang menentukan keterbacaan adalah PDF berbasis teks dengan font tertanam dan peta Unicode yang benar, bukan jenis fontnya. Semua font di tabel ini memenuhi syarat itu (diuji oleh ATS smoke test).
- Perbedaannya ada di DOCX: Calibri terpasang di hampir semua komputer dengan Word, sehingga DOCX tampil sama dengan PDF. Inter tidak terpasang secara bawaan, sehingga Word akan menggantinya dan tata letak bergeser.
- Calibri juga font yang paling familiar bagi recruiter di Indonesia dan dipakai CV v13-swe.
- Arimo (Arial) adalah alternatif sans-serif yang sama amannya.

Lisensi di tabel sudah dicek di repo `google/fonts` (2026-12-19): semuanya berada di folder `ofl/`. Tetap sertakan file `OFL.txt` tiap font di `public/fonts/<font>/`.

- Setiap font dibundel dalam 4 varian (regular, bold, italic, bold italic) format TTF, dimuat malas saat dipilih.
- Untuk font tanpa padanan komersial (Inter, Source Sans 3, EB Garamond), DOCX menulis namanya apa adanya; Word akan mengganti font bila tidak terpasang. Tampilkan catatan ini di UI.

## 8. Layout dokumen CV (template default)

Mengikuti CV v13-swe. Ukuran relatif terhadap `bodySize` (default 10 pt).

| Elemen | Aturan |
|---|---|
| Nama | `nameSize`, tebal, rata tengah |
| Headline (opsional) | `bodySize`, rata tengah |
| Kontak | satu atau dua baris rata tengah, dipisah ` \| `. URL ditulis sebagai teks (`github.com/kkevinsm`), juga dijadikan link |
| Judul section | `headingSize`, tebal, kapital (bila `headingCase: upper`), garis bawah 0,75 pt penuh lebar, jarak atas 7 pt, bawah 2 pt |
| Entri: baris 1 | `title` tebal (diikuti `, organization` bila diisi) di kiri; rentang tanggal di kanan memakai tab stop rata kanan |
| Entri: baris 2 | `subtitle` miring; `location` digabung bila ada |
| Bullet | karakter `•`, indent 0,2 inci, hanging indent 0,15 inci sehingga baris kedua sejajar teks |
| `labeledLine` bulleted | seperti bullet; `label:` tebal lalu isi |
| `labeledLine` tanpa bullet | rata kiri margin; hanging indent 0 |
| `subheading` | tebal, `bodySize` |
| `paragraph` | mengikuti `align` |
| Jarak antar entri | 3 pt |

Aturan pemisahan halaman:
- Judul section tidak boleh menjadi baris terakhir di halaman (`minPresenceAhead`).
- Baris 1 dan 2 entri plus bullet pertama tidak dipisah halaman.

Larangan (dijaga oleh test): tabel, text box, header/footer berisi kontak, gambar, ikon font, warna teks selain hitam/abu gelap, dua kolom.

## 9. Arsitektur

```
app/
  page.tsx                 // shell editor (client component)
  api/ai/proxy/route.ts    // proxy stateless, hanya untuk provider tanpa CORS
components/                // UI (§5)
lib/
  schema/                  // Zod schema, migrasi, fixture loader
  store/                   // Zustand store + operasi (tambah, pindah, hapus)
  render/
    pdf/                   // komponen @react-pdf/renderer + registrasi font
    pdf.worker.ts          // render ke Blob di Web Worker
    docx/                  // builder library docx
    layout.ts              // aturan bersama: format tanggal, teks kontak, inline bold/italic
  import/
    pdf-text.ts            // pdfjs-dist: ekstraksi + gabung baris
    ocr.worker.ts          // tesseract.js
    docx-text.ts           // mammoth
    heuristic-parser.ts    // teks -> Resume
  ai/
    providers.ts           // definisi 4 provider, endpoint, header, list-models
    client.ts              // panggilan langsung atau via proxy, streaming
    prompts.ts             // system prompt (aturan anti-fabrikasi)
  ats/rules.ts             // ATS check
public/fonts/              // TTF yang dibundel
fixtures/                  // CV contoh untuk test
tests/                     // unit + ATS smoke
e2e/                       // Playwright
```

Alur data:

```
form (panel kiri) ─► Zustand store ─► debounce 400 ms ─► pdf.worker ─► Blob ─► PreviewPane
                          │                                    └────────► Unduh PDF
                          ├─► docx builder ─► Unduh DOCX
                          ├─► IndexedDB (autosave)
                          └─► ats/rules ─► AtsPanel
```

Panggilan AI:

| Provider | Catatan implementasi |
|---|---|
| OpenAI | Chat Completions / Responses API, header `Authorization: Bearer` |
| Claude | Messages API, header `x-api-key`, `anthropic-version`, dan `anthropic-dangerous-direct-browser-access: true` untuk panggilan dari browser |
| Gemini | `generateContent` / `streamGenerateContent?alt=sse`, structured output lewat `responseSchema` |
| DeepSeek | API kompatibel OpenAI; status CORS diverifikasi di spike |

Daftar model diambil dari endpoint list-models tiap provider dan di-cache 10 menit. Satu fallback ID model per provider disimpan hanya di `lib/ai/providers.ts`.

## 10. Aksesibilitas

- Semua kontrol bisa dioperasikan dengan keyboard; urutan tab mengikuti urutan visual.
- Drag and drop punya alternatif keyboard dan tombol "Naik/Turun" di menu ⋯.
- Toggle tema dan zoom memiliki `aria-label` dan status `aria-pressed`.
- Preview memiliki teks alternatif ringkas; isi CV juga dapat dibaca lewat panel form.
- Target sentuh minimal 32 px di desktop, 44 px di layar sentuh.

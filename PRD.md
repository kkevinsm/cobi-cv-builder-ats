# PRD: Cobi - CV Builder

> Status: Draft v0.2 (2026-12-19)
> Pemilik: Kevin Safrisal Maulana
> Dokumen terkait: [DESIGN.md](DESIGN.md), [AGENTS.md](AGENTS.md)

## 1. Ringkasan

Aplikasi web untuk menyusun CV yang **ATS-friendly**. Panel kiri berisi form, panel kanan menampilkan preview siap cetak. Urutan dan nama section bebas diatur (drag and drop), kategori skill bisa dibuat sendiri, dan hasilnya bisa diunduh sebagai DOCX atau PDF berbasis teks yang ringan. CV lama bisa diimpor (PDF, DOCX, atau hasil scan lewat OCR) untuk diedit ulang. Tersedia asisten AI dengan bring-your-own-key (Gemini, Claude, DeepSeek, OpenAI).

Format default meniru CV v13-swe milik Kevin: nama di tengah, kontak satu baris, judul section huruf kapital dengan garis bawah, entri dengan judul tebal di kiri dan tanggal rata kanan, subjudul miring, lalu bullet.

## 2. Masalah

- Builder CV yang ada biasanya mengunci urutan section, memakai layout dua kolom, ikon, atau tabel yang merusak parsing ATS.
- Format "label: isi" seperti bagian *Skills, Achievements & Other Experience* (lihat §6.3) jarang didukung, sehingga orang kembali ke Word dan menata manual.
- Mengedit ulang CV lama berarti mengetik ulang dari PDF.
- Fitur AI di builder lain berbayar langganan; pengguna yang sudah punya API key tidak bisa memakainya.

## 3. Tujuan dan non-tujuan

**Tujuan (MVP)**
1. Membuat CV dari nol atau dari impor dalam waktu kurang dari 15 menit.
2. Setiap file yang diekspor lolos *ATS smoke test* (§9): teks bisa diekstrak dengan urutan baca yang benar, tanpa karakter rusak.
3. Preview identik dengan PDF yang diunduh (satu renderer, lihat §8.2).
4. Semua data tetap di browser pengguna. Tidak ada akun, tidak ada server penyimpan CV.

**Non-tujuan (MVP)**
- Akun, login, sinkronisasi cloud, kolaborasi.
- Template dua kolom, foto, ikon, grafik skill bar. Semua itu bertentangan dengan tujuan ATS.
- Editor rich-text bebas (WYSIWYG di halaman). Pengeditan lewat form.
- Pembuatan surat lamaran (kandidat fase berikutnya).

## 4. Pengguna

- **Utama:** mahasiswa tingkat akhir dan fresh graduate di Indonesia yang melamar ke perusahaan memakai ATS (bank, BUMN, startup), sering dalam dua versi CV (misalnya varian SWE dan varian industri).
- **Sekunder:** profesional yang memperbarui CV lama.

## 5. User stories

| ID | Sebagai pengguna, saya ingin... | Prioritas |
|---|---|---|
| US-01 | mengisi data diri, kontak, dan link di bagian header | P0 |
| US-02 | menambah section dari template (Summary, Work Experience, Education, Projects, Skills, Organisations, Certifications, Custom) | P0 |
| US-03 | mengganti nama section sesuka saya | P0 |
| US-04 | menyeret section untuk mengubah urutan, juga dengan keyboard | P0 |
| US-05 | menyeret entri dan bullet di dalam section | P0 |
| US-06 | membuat kategori skill sendiri (misalnya Programming Languages, Frontend, Backend) | P0 |
| US-07 | membuat format "subjudul + label: isi" dengan atau tanpa bullet, seperti §6.3 | P0 |
| US-08 | menyembunyikan section tanpa menghapusnya | P0 |
| US-09 | memilih font, ukuran font, perataan paragraf, margin, dan ukuran kertas | P0 |
| US-10 | melihat preview siap cetak yang berubah saat saya mengetik | P0 |
| US-11 | mengunduh PDF berbasis teks yang ringan | P0 |
| US-12 | mengunduh DOCX yang tetap rapi saat dibuka di Word | P0 |
| US-13 | mengimpor CV lama (PDF teks, PDF scan, gambar, DOCX) lalu mengoreksi hasilnya | P0 |
| US-14 | menyimpan dan membuka proyek CV sebagai file JSON tanpa kehilangan data | P0 |
| US-15 | beralih dark mode dan light mode | P0 |
| US-16 | memasukkan API key sendiri dan memilih provider AI | P1 |
| US-17 | meminta AI merapikan bullet tanpa menambah fakta | P1 |
| US-18 | menempel job description lalu melihat keyword yang belum ada di CV | P1 |
| US-19 | memakai AI untuk menyusun hasil impor menjadi section yang rapi | P1 |
| US-20 | melihat daftar peringatan ATS (ATS check) | P1 |
| US-21 | menyimpan beberapa CV (varian) dan menduplikasi satu CV | P1 |
| US-22 | undo dan redo | P1 |
| US-23 | menyembunyikan satu entri atau bullet hanya di varian tertentu | P2 |

## 6. Kebutuhan fungsional

### 6.1 Model dokumen

Satu CV terdiri dari `header`, `style`, dan daftar `sections` berurutan. Setiap section punya `title` bebas, `visible`, dan daftar **blok**. Semua jenis isi dibangun dari lima jenis blok, sehingga template hanyalah preset blok:

| Blok | Isi | Dipakai untuk |
|---|---|---|
| `paragraph` | teks | Summary, deskripsi bebas |
| `entry` | title, organization, location, startDate, endDate, current, subtitle, bullets[] | pekerjaan, pendidikan, proyek, organisasi |
| `bullet` | teks | daftar bebas, achievement |
| `labeledLine` | label, value, bulleted (bool) | kategori skill, "Languages: ...", "Certifications: ..." |
| `subheading` | teks | pengelompokan di dalam section, misalnya "Hard Skills/Technical:" |

Skema lengkap ada di DESIGN.md §6. Skema divalidasi Zod dan memakai `schemaVersion` untuk migrasi.

### 6.2 Section

- Template awal: Summary, Work Experience, Education, Projects, Skills, Organisations, Certifications & Achievements, Custom.
- Nama section bisa diubah langsung (inline edit). Saat nama tidak umum (misalnya "Petualangan Karier"), ATS check memberi saran nama standar, tapi tidak memaksa.
- Section bisa diseret, disembunyikan, diduplikasi, dihapus (dengan undo).
- Header (nama dan kontak) selalu di atas dan tidak ikut diseret. Ini disengaja: ATS mencari kontak di awal dokumen.

### 6.3 Format "Skills, Achievements & Other Experience"

Harus bisa dibuat persis seperti contoh berikut (fixture uji `fixtures/skills-achievements.json`):

```
SKILLS, ACHIEVEMENTS & OTHER EXPERIENCE            <- judul section
Hard Skills/Technical:                              <- subheading
  • Programming Languages: Web Development ...      <- labeledLine, bulleted
  • Database Management: MySQL, PostgreSQL, ...     <- labeledLine, bulleted
  • Frameworks & Libraries: Laravel, Next.JS, ...
Soft Skills: Collaborative, Leadership, ...         <- labeledLine, tidak bulleted
Languages: Indonesia (Native proficiency), ...
Achievement: 1st Winner: Final Project ...          <- teks panjang membungkus dengan rapi
Participant: LIGA PKM VGK ITS 2024 with "..."
```

Aturan render: label tebal diikuti titik dua, isi normal; baris yang membungkus mengikuti margin teks (bukan kembali ke tepi kiri bullet).

### 6.4 Kategori skill kustom

- Section Skills berisi `labeledLine`; label = nama kategori, value = daftar skill dipisah koma.
- Tombol "Tambah kategori" dengan saran: Languages, Frontend, Backend & APIs, Databases, Cloud & DevOps, Testing, AI Tooling, Tools.
- Kategori bisa diseret, diganti nama, dihapus.

### 6.5 Gaya dan tata letak

| Pengaturan | Pilihan | Default |
|---|---|---|
| Font | daftar font aman ATS yang dibundel (DESIGN.md §7) | Carlito (setara Calibri) |
| Ukuran teks isi | 9-12 pt, langkah 0,5 | 10 pt |
| Ukuran nama | 14-22 pt | 16 pt |
| Ukuran judul section | 10-13 pt | 10,5 pt |
| Perataan paragraf | kiri, rata kiri-kanan (justify) | kiri |
| Spasi baris | 1,0-1,4 | 1,15 |
| Margin | 0,5-1 inci | 0,65 inci |
| Kertas | A4, Letter | A4 |
| Format tanggal | "Sep 2026", "09/2026", "September 2026" | "Sep 2026" |
| Bahasa label otomatis | EN, ID ("Present"/"Sekarang") | EN |

Perataan berlaku untuk `paragraph` dan teks bullet. Judul entri dan tanggal tidak terpengaruh.

### 6.6 Preview

- Panel kanan menampilkan halaman kertas sesungguhnya dengan nomor halaman dan pemisah halaman.
- Diperbarui maksimal 400 ms setelah berhenti mengetik.
- Zoom (fit width, 75%, 100%, 125%).
- Indikator jumlah halaman; peringatan bila lebih dari 2 halaman.
- Kertas tetap putih saat dark mode.

### 6.7 Ekspor

- **PDF:** berbasis teks (bukan gambar), font di-subset, stream dikompres. Target < 150 KB untuk CV 2 halaman. "PDF terkompres" berarti hal ini; aplikasi **tidak** merasterisasi halaman karena itu menghapus teks yang dibaca ATS.
- **DOCX:** paragraf asli Word, bullet memakai numbering Word, tanggal rata kanan memakai tab stop (bukan tabel atau text box), judul section memakai border bawah paragraf. Nama font di DOCX memakai nama aslinya (misalnya Carlito ditulis sebagai "Calibri", lihat DESIGN.md §7).
- **JSON proyek:** ekspor dan impor tanpa kehilangan data.
- Nama file default: `CV_<NAMA>_<YYYY>.pdf`.

### 6.8 Impor CV lama

Alur: unggah file → ekstraksi teks → penyusunan section → layar tinjau (kiri teks mentah, kanan hasil susunan) → terapkan ke CV baru (tidak menimpa CV yang sedang dibuka).

| Input | Ekstraksi |
|---|---|
| JSON proyek | langsung, tanpa kehilangan |
| PDF dengan layer teks | pdf.js `getTextContent`, digabung per baris memakai posisi y |
| PDF hasil scan / halaman tanpa teks | render halaman ke canvas → OCR tesseract.js (eng + ind) di Web Worker |
| Gambar (PNG, JPG) | OCR tesseract.js |
| DOCX | mammoth (mempertahankan heading dan list) |

Penyusunan section:
1. **Tanpa AI (selalu tersedia):** heuristik. Judul section dikenali dari kamus nama umum EN/ID dan baris huruf kapital; tanggal dari regex rentang tanggal; bullet dari penanda `•`, `-`, `*`, angka; pola "Label: isi" menjadi `labeledLine`.
2. **Dengan AI (opsional, butuh key):** teks dikirim ke provider pilihan, keluaran JSON divalidasi Zod, retry sekali bila tidak valid. AI dilarang menambah atau mengubah fakta.

Batasan yang harus jelas di UI: OCR bisa salah membaca angka dan tanggal; pengguna wajib meninjau. Data bahasa OCR (± 10 MB) diunduh saat pertama dipakai lalu di-cache.

### 6.9 Asisten AI (BYOK)

- Provider: Gemini, Claude (Anthropic), DeepSeek, OpenAI. Pengguna memasukkan key dan memilih model dari daftar yang diambil lewat endpoint list-models provider, atau mengetik ID model manual.
- Fitur:
  - **Rapikan bullet:** kata kerja aktif, ringkas, tense konsisten. Tampil sebagai saran (diff) yang harus diterima per bullet.
  - **Cocokkan dengan JD:** keyword dari job description yang belum ada di CV, dikelompokkan "sudah ada", "ada tapi dengan istilah lain", "belum ada". Tidak ada penulisan otomatis pengalaman baru.
  - **Susun hasil impor** (§6.8).
- Saran teks ditampilkan bertahap (streaming) bila provider mendukung.
- Aturan kejujuran, wajib di system prompt: jangan menambah angka, teknologi, jabatan, atau pencapaian yang tidak ada di input.
- Penyimpanan key: default `sessionStorage` (hilang saat tab ditutup). Opsi "Ingat di perangkat ini" menyimpan di `localStorage` dengan peringatan bahwa key tersimpan tanpa enkripsi yang berarti. Key tidak pernah disimpan atau dicatat di server.
- Jalur panggilan: langsung dari browser ke provider bila provider mengizinkan CORS. Untuk provider yang tidak mengizinkan, lewat route proxy *stateless* yang meneruskan key dari header dan tidak mencatat body. Status CORS tiap provider dibuktikan di spike (§12).

### 6.10 ATS check

Daftar peringatan dengan tingkat (error, warning, info), bisa diklik untuk lompat ke kolomnya:
- Tidak ada email atau nomor telepon.
- Font di luar daftar aman.
- Nama section tidak standar (saran nama standar).
- Format tanggal tidak konsisten antar entri.
- Entri tanpa tanggal.
- Bullet lebih dari 2 baris.
- Lebih dari 2 halaman.
- Karakter yang sering rusak saat parsing (emoji, simbol dekoratif).

### 6.11 Penyimpanan lokal

- Autosave ke IndexedDB setiap 1 detik setelah perubahan.
- Daftar CV (P1): buat, duplikasi, ganti nama, hapus.
- Tidak ada data yang dikirim ke server selain permintaan AI yang dipicu pengguna.

### 6.12 Tema dan navbar

- Dark mode dan light mode, default mengikuti sistem, pilihan disimpan.
- Navbar glassmorphism menempel di atas. Rincian di DESIGN.md §4.

## 7. Kebutuhan non-fungsional

| Area | Target |
|---|---|
| Performa | Interaktif < 2,5 s di laptop menengah; render preview 2 halaman < 300 ms di worker |
| Ukuran ekspor | PDF 2 halaman < 150 KB; DOCX < 50 KB |
| Aksesibilitas | WCAG 2.2 AA; drag and drop bisa dengan keyboard; fokus terlihat; kontras lolos di kedua tema |
| Responsif | Desktop: dua panel dengan pembatas yang bisa digeser. Layar < 1024 px: tab "Edit" / "Preview" |
| Browser | Chrome, Edge, Firefox, Safari versi stabil terbaru |
| Privasi | Tanpa analitik pihak ketiga yang membaca isi CV; tanpa cookie pelacak |
| Offline | Edit, preview, dan ekspor tetap jalan tanpa internet setelah halaman termuat (AI dan unduhan data OCR pertama butuh internet) |

## 8. Keputusan teknis utama

1. **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS 4, dideploy ke Cloudflare Workers milik pemilik via OpenNext (`@opennextjs/cloudflare`). Domain kustom menyusul; sementara memakai subdomain `*.workers.dev`. Hampir semua logika berjalan di client.
2. **Satu renderer untuk preview dan PDF:** `@react-pdf/renderer` dijalankan di Web Worker. Preview menampilkan PDF hasil render yang sama dengan yang diunduh, sehingga tidak ada perbedaan tampilan. Konsekuensinya, font harus dibundel sebagai file TTF.
3. **DOCX:** library `docx`, dibangun dari model dokumen yang sama.
4. **Drag and drop:** `@dnd-kit` (mendukung keyboard dan screen reader).
5. **State:** Zustand; undo/redo lewat riwayat snapshot (P1).
6. **Validasi:** Zod untuk skema dokumen, impor JSON, dan keluaran AI.
7. **Impor:** `pdfjs-dist`, `tesseract.js`, `mammoth`, semuanya di client.

## 9. Pengujian

- **Unit (Vitest):** skema dan migrasi; reducer operasi section/blok; parser heuristik impor (dengan fixture teks CV); format tanggal; aturan ATS check; builder DOCX dan PDF.
- **ATS smoke test (Vitest, Node):** untuk fixture CV lengkap, ekspor PDF dan DOCX, lalu ekstrak teks (pdf.js untuk PDF, mammoth untuk DOCX) dan pastikan:
  - semua teks fixture muncul;
  - urutan baca sama dengan urutan section;
  - tanggal muncul di baris yang sama dengan judul entrinya;
  - tidak ada karakter pengganti (`�`) dan tidak ada kata yang terpecah per huruf.
- **Smoke E2E (Playwright):** buka aplikasi; tambah section; ganti nama; urutkan ulang dengan keyboard; tambah kategori skill; ubah font dan perataan; toggle dark mode; unduh PDF dan DOCX lalu pastikan berkasnya ada dan teksnya bisa diekstrak; impor PDF fixture.
- **Round-trip:** ekspor JSON lalu impor menghasilkan dokumen yang identik.

## 10. Metrik keberhasilan

- 100% fixture lolos ATS smoke test di CI.
- PDF fixture 2 halaman < 150 KB.
- Impor PDF berlayer teks dari CV v12: minimal 90% baris masuk ke section yang benar tanpa AI (diukur manual pada 3 CV contoh).
- Pengguna bisa membuat ulang CV v13-swe (struktur dan isi) tanpa menyentuh Word.

## 11. Rilis bertahap

| Fase | Isi |
|---|---|
| M1: Inti | model dokumen, form semua blok, drag and drop, preview react-pdf, ekspor PDF, tema, navbar |
| M2: Ekspor dan ATS | ekspor DOCX, JSON proyek, ATS smoke test, ATS check |
| M3: Impor | PDF teks, DOCX, OCR, parser heuristik, layar tinjau |
| M4: AI | pengaturan BYOK, rapikan bullet, cocokkan JD, susun hasil impor |
| M5: Rapi | banyak CV, undo/redo, offline (service worker) |

## 12. Risiko dan pertanyaan terbuka

| # | Risiko / pertanyaan | Penanganan |
|---|---|---|
| R1 | Tidak semua provider mengizinkan panggilan langsung dari browser (CORS). | Spike di awal M4: uji keempat provider. Yang gagal lewat proxy stateless. |
| R2 | Font komersial (Calibri, Arial, Times New Roman) tidak boleh dibundel. | Pakai padanan metrik berlisensi terbuka (DESIGN.md §7). |
| R3 | Layout PDF dan DOCX bisa sedikit berbeda karena Word memakai mesin layout sendiri. | Terima selisih kecil; ATS smoke test memastikan isi dan urutan sama. |
| R4 | OCR lambat untuk banyak halaman dan sering salah membaca tanggal. | Worker, progres per halaman, tinjauan wajib. |
| R5 | Parser heuristik gagal pada CV dua kolom. | Deteksi kolom dari posisi x pdf.js; bila ragu, sarankan AI atau edit manual. |
| Q1 | Nama produk dan domain? | **Diputuskan:** Cobi - CV Builder, deploy ke Cloudflare. Domain menyusul. |
| Q2 | Perlu template visual selain default? | **Diputuskan:** satu template di MVP; variasi lewat pilihan font. |
| Q3 | Perlu dukungan bahasa UI selain Indonesia/Inggris? | Usul: tidak di MVP. |

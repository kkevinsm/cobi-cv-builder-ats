# AGENTS.md: aturan kerja untuk coding agent

Baca [PRD.md](PRD.md) dan [DESIGN.md](DESIGN.md) sebelum menulis kode. Bila ada konflik, urutan prioritas: instruksi pengguna > AGENTS.md > DESIGN.md > PRD.md.

## Ringkas proyek

Cobi - CV Builder: CV builder ATS-friendly, dideploy ke Cloudflare Workers via OpenNext. Next.js (App Router) + TypeScript + Tailwind 4. Logika di client. Preview dan PDF memakai `@react-pdf/renderer` di Web Worker, DOCX memakai `docx`, impor memakai `pdfjs-dist` + `tesseract.js` + `mammoth`, drag and drop memakai `@dnd-kit`, state memakai Zustand, validasi memakai Zod.

## Perintah

```bash
npm install
npm run dev          # localhost:3000
npm run lint
npm run typecheck    # tsc --noEmit
npm test             # vitest run (unit + ATS smoke)
npm run test:e2e     # playwright
npm run build
npm run cloudflare:preview   # opennextjs-cloudflare preview (cek sebelum deploy)
npm run cloudflare:deploy    # hanya bila diminta pemilik
```

Sebuah tugas belum selesai sebelum `lint`, `typecheck`, `test`, dan `build` lulus. Laporkan perintah yang dijalankan dan hasilnya. Jangan klaim lulus tanpa menjalankannya.

## Invarian ATS (tidak boleh dilanggar)

1. Ekspor PDF selalu berbasis teks. Jangan pernah merasterisasi halaman, memakai `html2canvas`, atau menyimpan CV sebagai gambar.
2. Satu kolom. Tidak ada tabel untuk layout, text box, gambar, ikon font, atau kontak di header/footer halaman.
3. Tanggal rata kanan memakai tab stop (DOCX) atau flex dalam satu baris (react-pdf), bukan tabel.
4. Bullet DOCX memakai numbering Word, bukan karakter `•` yang diketik di awal paragraf.
5. Preview dan PDF berasal dari renderer yang sama. Jangan membuat renderer HTML terpisah untuk preview.
6. Setiap perubahan pada `lib/render/**` wajib lolos ATS smoke test (`tests/ats-smoke.test.ts`).

## Konvensi kode

- TypeScript `strict`. Tanpa `any`; pakai `unknown` lalu validasi dengan Zod di batas kepercayaan (impor file, keluaran AI, localStorage/IndexedDB).
- Semua operasi dokumen lewat fungsi di `lib/store/`; komponen tidak memodifikasi state langsung.
- Satu sumber aturan layout bersama di `lib/render/layout.ts` (format tanggal, teks kontak, parsing bold/italic). Builder PDF dan DOCX memakainya, jangan menduplikasi.
- Komponen UI memakai token warna dari DESIGN.md §2 lewat CSS variable. Jangan menulis hex langsung di komponen.
- Teks UI dalam bahasa Indonesia; label otomatis di CV mengikuti `style.locale`.
- Komentar hanya untuk alasan yang tidak terlihat dari kode.
- Dependensi baru hanya bila menghemat banyak kode dan belum ada padanannya di daftar stack. Sebutkan alasannya di ringkasan perubahan.

## AI (BYOK)

- API key tidak boleh dikirim ke server kecuali lewat `app/api/ai/proxy/route.ts`, dan route itu tidak boleh mencatat, menyimpan, atau meneruskan key ke tempat lain. Jangan menambah logging body request di sana.
- Jangan menaruh key di URL kecuali provider mewajibkannya; jangan pernah mencetak key ke console.
- Semua system prompt ada di `lib/ai/prompts.ts` dan wajib memuat aturan: jangan menambah angka, teknologi, jabatan, perusahaan, atau pencapaian yang tidak ada di input.
- Keluaran terstruktur dari AI divalidasi Zod; bila gagal, retry sekali dengan pesan error; bila masih gagal, tampilkan error, jangan memakai data setengah jadi.
- ID model fallback hanya di `lib/ai/providers.ts`.

## Pengujian

- Unit test untuk setiap logika bercabang baru: operasi store, parser impor, aturan ATS, format tanggal, builder ekspor.
- Fixture di `fixtures/`. Tambahkan fixture baru bila menemukan kasus impor yang gagal, lalu buat test-nya.
- ATS smoke test: ekspor fixture ke PDF dan DOCX, ekstrak teks, cek kelengkapan, urutan, tanggal satu baris dengan judul, dan tidak ada karakter `�`. Lihat PRD §9.
- E2E Playwright cukup untuk alur utama di PRD §9. Jangan menulis E2E untuk setiap detail UI.
- Test tidak boleh memanggil API AI sungguhan. Mock di level `lib/ai/client.ts`.

## Batasan

- Jangan menambahkan akun, database server, analitik, atau pelacak.
- Jangan mengubah skema `Resume` tanpa menaikkan `schemaVersion` dan menambah fungsi migrasi beserta test-nya.
- Jangan commit API key, file `.env`, atau CV pribadi pengguna (selain fixture yang disepakati).
- Jangan mengerjakan fase berikutnya (PRD §11) sebelum fase saat ini selesai dan diverifikasi, kecuali diminta.

## Format laporan akhir tugas

1. Ringkasan perubahan per file.
2. Perintah verifikasi yang dijalankan dan hasilnya (lulus/gagal, jumlah test).
3. Yang tidak dikerjakan atau belum diverifikasi, dan risikonya.

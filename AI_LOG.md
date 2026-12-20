# Log Penggunaan AI (Keamanan Komputasi dan Siber - Tugas 1)

* **Alat yang digunakan:** Gemini
* **Tujuan penggunaan:** Membantu menyusun struktur awal dokumen Threat Model (STRIDE) dan merumuskan bahasa teknis untuk rencana kontrol risiko prioritas.
* **Ringkasan perintah (Prompt):** "Bantu saya membuat 10 threat STRIDE dan 5 risiko prioritas berdasarkan DFD aplikasi web Next.js Kosibu yang sudah dibuat sebelumnya."
* **Bagian yang dipakai/diubah:** Seluruh tabel STRIDE dan Risk Register diadaptasi dari draf AI, kemudian ditinjau ulang agar sesuai dengan komponen nyata di dalam proyek (seperti penyesuaian aset Next.js dan DFD Kosibu).
* **Cara memeriksa kebenaran:** Meninjau kembali referensi materi Pekan 3 (Threat Modeling) dan memastikan setiap ancaman yang dihasilkan AI benar-benar merujuk pada panah dan komponen di dalam diagram.

---

# Log Penggunaan AI (Kriptografi - Tugas 2)

- **Alat yang Digunakan:** Google Gemini AI.
- **Tujuan Penggunaan:** Membantu memahami implementasi fungsi `crypto` Node.js untuk mode AEAD (AES-256-GCM), membangkitkan kunci menggunakan HKDF, dan menyusun skenario penolakan gagal tertutup.
- **Ringkasan Perintah (Prompt):** "Bantu saya membuat skrip pengujian AES-256-GCM menggunakan modul crypto Node.js lengkap dengan derivasi kunci HKDF dan 4 skenario pembuktian penolakan."
- **Bagian yang Dipakai/Diubah:** Implementasi fungsi enkripsi/dekripsi AEAD beserta metode `.setAAD()` dan `hkdfSync` dari AI diadaptasi ke dalam fail `uji-kriptografi.ts` dan disesuaikan dengan konteks proyek Kosibu.
- **Cara Memeriksa Kebenaran:** Melakukan eksekusi skrip secara lokal di terminal dan memastikan bahwa skenario modifikasi data atau kunci yang salah secara konsisten ditolak (error) sesuai prinsip gagal tertutup (*fail-closed*).


---

# Log Penggunaan AI (Praktikum PAW - Modul 7: Debugging dan Telaah Kode)

- **Alat yang Digunakan:** Antigravity / Gemini.
- **Tujuan Penggunaan:** Menerapkan kode usulan AI sesuai skenario Modul 7 pada entitas `Kos` dan `Ulasan`, menyempurnakan `.vscode/launch.json`, menelusuri dan memperbaiki 4 galat pada akar penyebabnya, menambahkan error boundary `app/kos/[id]/error.tsx`, serta menyusun dokumen teknis `docs/praktikum/modul-07.md`.
- **Ringkasan Perintah (Prompt):** "Kerjakan tugas Modul 7 Debugging dan Telaah Kode pada proyek Kosibu, perbaiki konfigurasi debugger VS Code, reproduksi dan perbaiki galat pada kode usulan AI beserta bukti tangkapan layar dan laporan di `docs/praktikum/modul-07.md`."
- **Bagian Kode AI & Galat yang Ditemukan:**
  1. `lib/skema.ts` — `tersedia: z.coerce.boolean()` mengubah string `"false"` menjadi `true` karena memakai `Boolean()`.
  2. `app/kos/actions.ts` — `redirect("/kos")` di dalam blok `try/catch` menyebabkan `NEXT_REDIRECT` tertelan `catch`, sehingga hapus kos tanpa ulasan gagal redirect.
  3. `app/kos/actions.ts` — `prisma.kos.delete()` pada kos berulasan memicu `P2003` (`Ulasan_kosId_fkey`) yang ditelan `catch` (`console.log("Gagal menghapus")`), dan galat tak terduga (`P2025`) belum ditangani `error.tsx`.
  4. `components/FormUlasan.tsx` — `useEffect(() => { setSisa(280 - isi.length); }, [])` menyebabkan penghitung sisa karakter tetap `280` saat mengetik dan memicu galat ESLint `react-hooks/set-state-in-effect`.
- **Perubahan yang Dilakukan:**
  - Mengganti `z.coerce.boolean()` dengan `z.stringbool()` di `lib/skema.ts`.
  - Menggunakan `prisma.$transaction` untuk menghapus ulasan dan kos secara atomik, tidak menelan galat tak terduga, dan memindahkan `redirect("/kos")` ke luar `try/catch` di `app/kos/actions.ts`, serta membuat `app/kos/[id]/error.tsx`.
  - Menghapus `useEffect` dan state `sisa` di `components/FormUlasan.tsx`, menggantinya dengan nilai turunan `const sisa = 280 - isi.length;`.
  - Menambahkan `await connection()` dan `<Suspense>` pada halaman Server Component `/kos`, `/kos/[id]`, dan `/kos/[id]/edit` agar selaras dengan Next.js 16.4 (`cacheComponents: true`).
- **Cara Memeriksa Kebenaran:** Menjalankan server `npm run dev -- --inspect` terhadap PostgreSQL lokal, mereproduksi keempat galat sebelum dan sesudah perbaikan (termasuk uji 5/5 ubah status, uji hapus kos tanpa/dengan ulasan, uji hapus 2 tab yang memicu `P2025` dan merender `error.tsx` dengan `digest`, serta uji ketik `"halo"` pada `FormUlasan`), lalu memastikan `npm run lint` dan `npx tsc --noEmit` lulus bersih tanpa galat maupun peringatan.

---

# Log Penggunaan AI (Praktikum PAW - Modul 8: RESTful API dengan Route Handlers)

- **Alat yang Digunakan:** Antigravity / Gemini.
- **Tujuan Penggunaan:** Menyusun skema validasi Zod 4 (`lib/skema.ts`), helper Problem Details RFC 9457 (`lib/api/problem.ts`), enam operasi *Route Handlers* di bawah `app/api/v1/kos`, spesifikasi OpenAPI 3.1 (`docs/api/openapi.yaml` & `redocly.yaml`), serta laporan teknis `docs/praktikum/modul-08.md`.
- **Ringkasan Perintah (Prompt):** "Terapkan langkah-langkah yang ada di Modul 8 ke dalam Kosibu sesuai skema Prisma yang sudah ada dan susun `docs/praktikum/modul-08.md` mengikuti rubrik penilaian."
- **Bagian yang Dipakai/Diubah:**
  - Pemisahan `skemaKosDasar` di `lib/skema.ts` agar aturan field dipakai bersama oleh *Server Actions* (Modul 5 & 7) dan *Route Handlers* (`skemaKosBaru`, `skemaKosUbah`, `skemaKueriKos`, `skemaId`).
  - Pembuatan helper `problem()`, `galatValidasi()`, `bacaJson()`, dan `bacaId()` di `lib/api/problem.ts` serta tiga berkas `route.ts` di bawah `app/api/v1/kos`.
- **Cara Memeriksa Kebenaran:** Menjalankan `npx prisma db seed`, menguji 16 kasus permintaan positif dan negatif menggunakan `curl -i` terhadap server Next.js lokal (memastikan status `200`, `201`, `204`, `400`, `404`, `405`, `409`, `422` beserta header `Location` dan `Content-Type: application/problem+json`), menjalankan `npx @redocly/cli lint docs/api/openapi.yaml` hingga valid tanpa galat, serta memastikan `npx tsc --noEmit` dan `npm run lint` lulus bersih.


---

# Log Penggunaan AI (Kriptografi — Tugas 3: Kunci Publik & Manajemen Kunci)

- **Alat yang Digunakan:** Antigravity / Gemini.
- **Tujuan Penggunaan:** Merancang dan mengintegrasikan fitur Sertifikat Keaslian Data Kos berbasis tanda tangan digital **Ed25519 (RFC 8032)** beserta pengelolaan siklus hidup kunci (pembangkitan, pembungkusan AES-256-GCM + HKDF-SHA256, rotasi terjadwal, dan penanganan kompromi kunci) ke dalam alur utama aplikasi Kosibu, menyusun 13 skenario pengujian otomatis Vitest, serta melengkapi dokumentasi `docs/kriptografi/tugas-03.md` dan `KEPUTUSAN.md`.
- **Ringkasan Perintah (Prompt):** "Kerjakan Tugas 3 Kriptografi (Integrasi Kriptografi Kunci Publik dan Manajemen Kunci) pada proyek Kosibu di branch `main` untuk tag `v0.3` sesuai rubrik R3 (Bagian A1–A3 dan Bagian B1–B4), tanpa menghapus isi dokumen lama pada `KEPUTUSAN.md`, `AI_LOG.md`, dan `README.md`."
- **Bagian yang Dipakai/Diubah:**
  - Modul inti server-only [`lib/kripto/manajemen-kunci.ts`](lib/kripto/manajemen-kunci.ts) (key wrapping AES-256-GCM + HKDF + AAD `kid`, sidik jari SHA-256 SPKI DER, rotasi `RETIRED_VERIFY_ONLY`, pencabutan darurat `COMPROMISED`) dan [`lib/kripto/tanda-tangan.ts`](lib/kripto/tanda-tangan.ts) (Ed25519 kanonik & verifikasi *fail-closed*).
  - Lima Route Handlers (`/api/v1/kos/[id]/sertifikat`, `/api/v1/kos/[id]/sertifikat/verifikasi`, `/api/v1/kripto/kunci-publik`, `/api/v1/kripto/kunci/rotasi`, `/api/v1/kripto/kunci/kompromi`) serta integrasi antarmuka [`components/VerifikasiSertifikatKos.tsx`](components/VerifikasiSertifikatKos.tsx) pada `/kos/[id]` dan [`components/PanelManajemenKunci.tsx`](components/PanelManajemenKunci.tsx) khusus `ADMIN` pada `/dasbor`.
  - Penyesuaian helper `bacaId()` pada route sertifikat dan verifikasi setelah pengujian awal mendeteksi tipe kembalian `number | null`.
  - Pengujian otomatis [`tests/kripto/tanda-tangan-kos.test.ts`](tests/kripto/tanda-tangan-kos.test.ts) (7 skenario) dan [`tests/kripto/manajemen-kunci.test.ts`](tests/kripto/manajemen-kunci.test.ts) (6 skenario), serta dokumen [`docs/kriptografi/tugas-03.md`](docs/kriptografi/tugas-03.md) dan pembaruan [`KEPUTUSAN.md`](KEPUTUSAN.md).
- **Cara Memeriksa Kebenaran:**
  1. Menjalankan langsung `npx vitest run tests/kripto --reporter=verbose` (13/13 pengujian lulus, termasuk uji negatif tampering, kunci penyerang, sidik jari palsu, rotasi, kompromi kunci, dan penolakan RBAC `401`/`403`) serta `npx vitest run` secara keseluruhan (50/50 lulus).
  2. Menjalankan benchmark lokal `node:crypto` untuk memverifikasi angka ukuran kunci/tanda tangan dan kecepatan Ed25519 vs ECDSA P-256 vs RSA-PSS 2048 pada `KEPUTUSAN.md`.
  3. Memverifikasi tidak ada kunci privat, token, atau rahasia yang terlacak Git (`git ls-files`, pemeriksaan `.env.example`, dan pengecekan `PRIVATE KEY` tidak muncul di respons `/api/v1/kripto/kunci-publik`).

---

# Log Penggunaan AI (Keamanan Komputasi dan Siber — Tugas 3 / `sec-0.3`)

- **Alat yang Digunakan:** Antigravity / Gemini.
- **Tujuan Penggunaan:** Menyusun konfigurasi segmentasi jaringan & TLS (`deploy/docker-compose.secure.yml`, `deploy/nginx/kosibu.conf`, `deploy/firewall-ufw.sh`), membuat skrip pengujian nyata TLS (`openssl s_client`), pemindaian secrets seluruh riwayat Git, backup terenkripsi AES-256-GCM + uji pemulihan PostgreSQL 18, mesin aturan deteksi & tuning False Positive (`lib/deteksi-insiden.ts`), serta menyusun laporan `security/network-data-security.md`, `security/alert-analysis.md`, `security/ir-playbook.md`, `security/incident-simulation.md`, dan memperbarui `security/asset-inventory.md` & `security/risk-register.md`.
- **Ringkasan Perintah (Prompt):** "Kerjakan Tugas 3 Keamanan Komputasi dan Siber (`sec-0.3`) Bagian A dan Bagian B sesuai rubrik pada proyek Kosibu di branch `main` tanpa menghapus isi lama pada berkas yang sudah ada."
- **Bagian yang Dipakai/Diubah:**
  - Konfigurasi deployment & firewall di folder `deploy/`, skrip verifikasi `scripts/sec-cek-jaringan-tls.mjs`, `scripts/sec-scan-secrets.mjs`, `scripts/sec-backup-restore.mjs`, dan `scripts/sec-simulasi-deteksi-dan-insiden.mjs`.
  - Modul log terpusat JSONL (`lib/log-keamanan.ts`) dan aturan deteksi + tuning (`lib/deteksi-insiden.ts`) serta pengujian otomatis `tests/keamanan/deteksi-insiden.test.ts` (6/6 lulus).
  - Penyesuaian `scripts/sec-cek-jaringan-tls.mjs` dari `execFileSync` ke `execFile` asinkron agar tidak memblokir event loop server HTTPS saat `openssl s_client` berjalan, serta penyaringan placeholder dokumentasi (`USER:PASSWORD`) pada `scripts/sec-scan-secrets.mjs`.
- **Cara Memeriksa Kebenaran:**
  1. Menjalankan langsung keempat skrip pengujian lokal (`sec-cek-jaringan-tls.mjs`, `sec-scan-secrets.mjs`, `sec-backup-restore.mjs`, `sec-simulasi-deteksi-dan-insiden.mjs`) dan memeriksa seluruh berkas bukti nyata di `security/bukti-sec03/`.
  2. Menjalankan `npx vitest run` secara keseluruhan (10/10 berkas, 56/56 pengujian lulus), `npx tsc --noEmit`, dan `npm run lint` tanpa galat.
  3. Memastikan `security/risk-register.md` mencantumkan secara jujur temuan lokal (`192.168.56.1:5432` & `W32Time`) sebagai risiko residual dan memastikan tidak ada secrets atau berkas `.lab/` yang terlacak Git.

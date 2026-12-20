# Kosibu - Sistem Informasi Kos Putri Demak

Kosibu adalah sebuah aplikasi web yang dirancang untuk mempermudah pengelolaan dan pencarian kamar kos khusus putri yang berlokasi di Demak, Jawa Tengah. Proyek ini dikembangkan sebagai bagian dari Tugas Terintegrasi (Milestone 1 dan 2) untuk mata kuliah Praktikum Pengembangan Aplikasi Web, Keamanan Komputasi dan Siber, serta Kriptografi.

## Konsep Produk

**Permasalahan yang Diselesaikan**
- **Calon Penyewa:** Kesulitan mendapatkan informasi akurat terkait ketersediaan kamar, spesifikasi, dan harga secara *real-time* tanpa harus datang langsung ke lokasi.
- **Pengelola Kos:** Membutuhkan sistem pencatatan digital yang rapi untuk mengubah status ketersediaan kamar dan harga agar tidak bergantung pada catatan manual.

**Sasaran Pengguna**
- **Pencari Kos (Publik):** Mahasiswi atau pekerja perempuan yang mencari hunian nyaman dan strategis.
- **Pengelola/Admin:** Pemilik kos yang perlu mengelola ketersediaan dan data kamar.

**Tujuan Aplikasi**
Menyediakan platform satu pintu yang interaktif, responsif, dan mudah diakses bagi calon penyewa untuk melihat katalog kamar, sekaligus menyediakan ruang dasbor admin bagi pengelola untuk memantau status propertinya.

## Perkembangan Fitur

**Fitur Awal (Milestone 1 - v0.1)**
- Katalog Kamar Dinamis yang ditarik dari *mock data*.
- Desain Responsif & Aksesibel menggunakan sistem grid Tailwind CSS.
- Halaman Login Admin dengan validasi sisi klien (*client-side validation*).
- Dasbor Admin dengan antarmuka tabel sederhana.

**Pembaruan Fitur (Milestone 2 - v0.2)**
Pada tahap ini, aplikasi telah terintegrasi dengan basis data relasional dan logika server yang utuh:
- **Integrasi Database:** Mengganti *mock data* dengan data persisten menggunakan PostgreSQL dan Prisma ORM 7.
- **Logika Server (CRUD):** Implementasi *Server Actions* Next.js untuk membaca, menambah, mengubah, dan menghapus (dengan relasi data/transaksi) data kos.
- **Validasi Sisi Server:** Penggunaan pustaka Zod untuk memvalidasi masukan *form* pengguna secara ketat, serta penanganan galat dari *database* (seperti *Unique Constraint* bila nama kos sudah ada).

## Bukti Validasi Server (Zod)
Berikut adalah bukti penolakan masukan tidak valid dari sisi server yang diimplementasikan pada Milestone 2:

**1. Bukti Validasi Kurang Karakter**
![Validasi Karakter](docs/praktikum/bukti-validasi-1.png)

**2. Bukti Validasi Nama Kembar (Unique Constraint - P2002)**
![Validasi Unik](docs/praktikum/bukti-validasi-2.png)

**3. Bukti Validasi Batas Maksimal Karakter**
![Validasi Maksimal](docs/praktikum/bukti-validasi-3.png)

## Skenario Pengujian CRUD & Relasi (Milestone 2)

| No | Skenario | Tujuan | Langkah Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| 1 | Create (Penyewa) | Menambah data penyewa baru | Mengisi form tambah penyewa valid & klik simpan | Data penyewa baru masuk ke database & tampil di UI | Data tersimpan & UI terbarui | ✅ Lulus |
| 2 | Read (Penyewa) | Menampilkan daftar penyewa | Membuka halaman `/penyewa` | Menampilkan seluruh data penyewa dari DB PostgreSQL | Daftar tampil sesuai DB | ✅ Lulus |
| 3 | Update (Penyewa) | Mengubah data penyewa | Mengedit NIK penyewa & klik simpan | NIK berubah di DB dan UI | NIK berhasil diubah | ✅ Lulus |
| 4 | Delete (Penyewa) | Menghapus data penyewa | Klik tombol hapus pada salah satu penyewa | Data hilang dari UI dan terhapus di DB | Data terhapus bersih | ✅ Lulus |
| 5 | Create (Kamar) | Menambah data kamar baru | Mengisi form tambah kamar valid & klik simpan | Data kamar baru masuk ke DB | Kamar baru berhasil dibuat | ✅ Lulus |
| 6 | Read (Kamar) | Menampilkan daftar kamar | Membuka halaman `/kamar` | Seluruh data kamar dari DB tampil di UI | Data kamar tampil sempurna | ✅ Lulus |
| 7 | Update (Kamar) | Mengubah status kamar | Mengubah status "Kosong" menjadi "Terisi" | Status kamar di DB dan UI berubah | Status terperbarui | ✅ Lulus |
| 8 | Delete (Kamar) | Menghapus data kamar | Klik tombol hapus pada kamar | Kamar terhapus dari DB | Data terhapus | ✅ Lulus |
| 9 | Relasi (Create) | Menautkan penyewa ke kamar | Membuat penyewa baru dan memilih ID Kamar yang ada | Data penyewa terhubung dengan kamar (Foreign Key) | Relasi tercipta dengan benar | ✅ Lulus |
| 10 | Relasi (Delete) | Menguji *Cascade Delete* (opsional) | Menghapus kamar yang memiliki penyewa | Sistem menolak penghapusan (Restrict) / menghapus data terkait | Sistem menahan penghapusan (aman) | ✅ Lulus |

## Teknologi yang Digunakan
- **Framework:** Next.js (App Router)
- **Library UI:** React
- **Bahasa Pemrograman:** TypeScript
- **Styling:** Tailwind CSS
- **Database:** PostgreSQL *(Baru di v0.2)*
- **ORM:** Prisma ORM 7 *(Baru di v0.2)*
- **Validasi Server:** Zod *(Baru di v0.2)*
- **Autentikasi & Sesi:** Better Auth `1.7.30` (`better-auth@1.7.30`) *(Baru di Modul 10)*

## Petunjuk Menjalankan Proyek Secara Lokal

Untuk menjalankan aplikasi ini di komputer Anda, ikuti langkah-langkah berikut:

### 1. Kloning Repositori & Instalasi Dependensi
```bash
git clone [https://github.com/rafly1764/Tubes_Kostibu_105224040.git](https://github.com/rafly1764/Tubes_Kostibu_105224040.git)
cd kosibu
npm install
2. Konfigurasi Environment
Salin fail .env.example menjadi .env lalu sesuaikan dengan kredensial PostgreSQL lokal Anda:

cp .env.example .env

3. Migrasi & Seed Database
Jalankan perintah ini untuk membangun tabel berdasarkan skema Prisma dan mengisi data awal (sintetis):

npx prisma migrate dev --name init
npx prisma db seed

4. Jalankan Server Pengembang (Development Server)

npm run dev
Buka http://localhost:3000 di peramban Anda untuk melihat aplikasi, atau langsung masuk ke Dasbor Admin untuk menguji fitur penambahan dan pengelolaan data.
```


---

## Progress Milestone 3 (v0.3) — Integrasi API, Autentikasi, Otorisasi, dan Keamanan

Milestone 3 (`v0.3`) melanjutkan basis produk Kosibu dari Milestone 1 (`v0.1`) dan Milestone 2 (`v0.2`) tanpa menghilangkan fitur katalog, CRUD, validasi Zod, maupun relasi basis data PostgreSQL + Prisma 7 yang sudah berjalan. Pada tahap ini, Kosibu dilengkapi RESTful API v1 berstandar RFC 9457 & OpenAPI 3.1, integrasi layanan eksternal cuaca Open-Meteo dengan strategi cache Next.js 16, autentikasi & otorisasi berbasis peran serta kepemilikan objek, dan mitigasi enam kategori risiko OWASP Top 10:2025.

### 1. Pembaruan Fitur & Arsitektur Aplikasi (v0.3)
- **RESTful API v1 (`app/api/v1/`):** Delapan operasi pada lima jalur resource (`GET`/`POST /api/v1/kos`, `GET`/`PATCH`/`DELETE /api/v1/kos/{id}`, `GET /api/v1/kos/{id}/ulasan`, `GET /api/v1/cuaca`, `GET /api/v1/pengguna`) dengan validasi masukan Zod (`lib/skema.ts`) dan respons galat seragam **Problem Details (RFC 9457)** (`lib/api/problem.ts`, `Content-Type: application/problem+json`).
- **Integrasi Layanan Eksternal & Cache Components:** Mengintegrasikan API cuaca gratis **Open-Meteo** (`lib/eksternal/cuaca.ts` berpenanda `server-only`, timeout 3 detik dengan `AbortSignal.timeout(3000)`, validasi Zod, dan fallback aman) yang ditampilkan secara langsung pada katalog kos melalui `components/KartuCuaca.tsx` di dalam batas `<Suspense>`. Data katalog publik di-cache dengan `"use cache"`, `cacheLife("hours")`, dan `cacheTag("kos")` (`lib/layanan/kos.ts`), serta dibatalkan (`revalidateTag("kos", "max")`) setiap mutasi berhasil. Kondisi antarmuka mencakup kerangka muat (`app/kos/loading.tsx`), kondisi gagal sebagian (kotak peringatan amber bila Open-Meteo tidak dapat dihubungi), dan *error boundary* (`app/kos/error.tsx`).
- **Autentikasi & Otorisasi Berbasis Peran + Kepemilikan:** Menggunakan **Better Auth `1.7.30`** (`lib/auth.ts`, `/api/auth/[...all]`, hashing `scrypt`, sesi server PostgreSQL, cookie `HttpOnly`) dengan dua peran (`PENGGUNA` dan `ADMIN`). Matriks izin *deny by default* diterapkan di `lib/otorisasi.ts`, verifikasi sesi server terpusat di `lib/dal.ts`, dan pembatasan kepemilikan `pemilikId` ditegakkan langsung pada kueri Prisma di Route Handlers maupun Server Actions (`app/dasbor/actions.ts`, `app/kos/actions.ts`, `app/actions.ts`), tidak hanya di `proxy.ts`.
- **Penguatan Keamanan OWASP Top 10:2025 (6 Kategori):** Mitigasi terverifikasi untuk **A01** (IDOR + `z.strictObject`), **A05** (SQL Injection terparameter & anti Stored XSS), **A02** (security headers, CSP, `poweredByHeader: false`, audit secrets), **A03** (`npm audit fix`, `npm ci`, `npm audit signatures`), **A07** (*rate limiting* login 5 percobaan/60 detik), dan **A09** (log keamanan JSON satu baris tanpa data sensitif di `lib/log-keamanan.ts`).

### 2. Daftar Endpoint RESTful API & Desain API
Spesifikasi lengkap OpenAPI 3.1.0 tersedia pada [`docs/api/openapi.yaml`](docs/api/openapi.yaml) (diverifikasi dengan `npx @redocly/cli lint docs/api/openapi.yaml` — **0 galat**).

| Metode | Path | Autentikasi / Peran | Kode Status | Ringkasan Fungsi |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/kos` | Publik | `200`, `400` | Daftar kos berpaginasi (`halaman`, `batas` maks 50, filter `tipe`) atau pencarian aman (`q` maks 50 karakter) |
| `POST` | `/api/v1/kos` | Sesi (`PENGGUNA`/`ADMIN`) | `201`, `400`, `401`, `403`, `409`, `422` | Membuat kos baru (`pemilikId` dari sesi), header `Location`, membatalkan cache tag `kos` |
| `GET` | `/api/v1/kos/{id}` | Publik | `200`, `400`, `404` | Detail satu kos berdasarkan `id` bilangan bulat positif |
| `PATCH` | `/api/v1/kos/{id}` | Pemilik kos atau `ADMIN` | `200`, `400`, `401`, `404`, `409`, `422` | Ubah sebagian field dengan `z.strictObject` dan `updateMany` bercakupan `pemilikId` |
| `DELETE` | `/api/v1/kos/{id}` | Pemilik kos atau `ADMIN` | `204`, `400`, `401`, `404`, `409` | Menghapus kos milik sendiri/`ADMIN`; `409` bila masih memiliki ulasan terkait (FK constraint) |
| `GET` | `/api/v1/kos/{id}/ulasan` | Publik | `200`, `400`, `404` | Daftar ulasan penyewa milik satu kos |
| `GET` | `/api/v1/cuaca` | Publik | `200`, `503` | Proksi server ke Open-Meteo (`Cache-Control: no-store`, fallback `503` Problem Details) |
| `GET` | `/api/v1/pengguna` | Sesi (`ADMIN`) | `200`, `401`, `403` | Daftar ringkas akun pengguna khusus `ADMIN` (DTO minimal tanpa hash/token) |

**Alasan Keputusan Desain API:**
- Memisahkan **`400 Bad Request`** (kesalahan sintaks JSON, `id` path tidak valid, atau parameter kueri di luar batas) dari **`422 Unprocessable Entity`** (JSON valid secara sintaksis namun melanggar aturan domain/skema Zod) sesuai RFC 9110.
- Memilih **`404 Not Found`** untuk akses silang kepemilikan (`PENGGUNA` mengubah/menghapus kos milik orang lain) agar tidak membocorkan keberadaan ID kos (*ID enumeration*), sambil tetap mengembalikan **`403 Forbidden`** pada pelanggaran peran murni seperti `GET /api/v1/pengguna`.
- Memilih **`409 Conflict`** pada `POST`/`PATCH` nama duplikat (`P2002`) dan `DELETE` kos yang masih memiliki ulasan (`P2003`) untuk menjaga integritas relasional.

### 3. Integrasi Layanan Eksternal (Open-Meteo) & Kondisi Layanan
- **Layanan:** Open-Meteo Forecast API (`https://open-meteo.com/en/docs`), gratis tanpa kunci API, diakses eksklusif dari server melalui `CUACA_API_URL` di `.env.local` (`lib/eksternal/cuaca.ts` memakai `import "server-only"`).
- **Penanganan Kondisi Layanan:**
  - **Memuat (`loading`):** Kerangka *skeleton* `app/kos/loading.tsx` dan fallback `<Suspense>` `"Memuat suhu kampus..."` pada kartu cuaca ([`docs/praktikum/modul9-kondisi-memuat.png`](docs/praktikum/modul9-kondisi-memuat.png)).
  - **Gagal Sebagian (*Partial Failure*):** Saat Open-Meteo timeout (> 3 detik), membalas 5xx, berubah skema, atau jaringan putus, `ambilCuaca()` mengembalikan `null` tanpa melempar galat; `KartuCuaca` menampilkan peringatan amber *"Data suhu kampus belum tersedia. Katalog tetap dapat digunakan."* sementara katalog tetap berfungsi normal ([`docs/praktikum/modul9-kondisi-sebagian.png`](docs/praktikum/modul9-kondisi-sebagian.png)).
  - **Galat Total (*Error Boundary*):** `app/kos/error.tsx` menampilkan pesan ramah pengguna dan tombol `"Coba lagi"` (`retry()`) tanpa membocorkan *stack trace* ([`docs/praktikum/modul9-kondisi-galat.png`](docs/praktikum/modul9-kondisi-galat.png)).

### 4. Konfigurasi Environment & Petunjuk Pengujian (v0.3)
Berkas [`.env.example`](.env.example) hanya memuat daftar variabel tanpa nilai rahasia (`DATABASE_URL`, `CUACA_API_URL`, `CUACA_API_KEY`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`). Berkas `.env`, `.env.local`, `.env.test`, dan `.lab/` diabaikan oleh `.gitignore`.

```bash
# 1. Siapkan migrasi pada basis data uji terpisah (produk_test)
npm run db:test
npx prisma generate

# 2. Jalankan seluruh pengujian otomatis API, layanan eksternal, dan keamanan (Vitest)
npm run test:run

# 3. Validasi spesifikasi OpenAPI 3.1
npx @redocly/cli lint docs/api/openapi.yaml

# 4. Pemeriksaan tipe, lint, dan header keamanan (saat npm run dev berjalan)
npx tsc --noEmit
npm run lint
node scripts/cek-header.mjs
```

### 5. Ringkasan Laporan Pengujian Otomatis (Vitest) & Keamanan
Seluruh **7 berkas uji (37 kasus uji)** pada basis data uji terpisah `produk_test` dan tiruan terkontrol lulus 100% (`npm run test:run`):

| Berkas Uji | Cakupan Skenario | Hasil Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :---: |
| [`tests/api/kos.test.ts`](tests/api/kos.test.ts) | `GET`/`POST /api/v1/kos`: paginasi `200`, query invalid `400`, `POST 201` + `Location` + `revalidateTag`, JSON rusak `400`, field kosong/enum invalid `422`, nama duplikat `409` | 7 kasus lulus sesuai `openapi.yaml` | 7/7 lulus | ✅ Lulus |
| [`tests/api/kos-id.test.ts`](tests/api/kos-id.test.ts) | `GET`/`PATCH`/`DELETE /api/v1/kos/{id}`: normal `200`/`204`, ID invalid `400`, tidak ada `404`, validasi `422`, hapus berulasan `409` | 11 kasus lulus sesuai `openapi.yaml` | 11/11 lulus | ✅ Lulus |
| [`tests/api/cuaca.test.ts`](tests/api/cuaca.test.ts) | `GET /api/v1/cuaca`: `200` + `Cache-Control: no-store`, fallback `503` Problem Details saat layanan gagal | 2 kasus lulus | 2/2 lulus | ✅ Lulus |
| [`tests/eksternal/cuaca.test.ts`](tests/eksternal/cuaca.test.ts) | `ambilCuaca()` dengan `vi.stubGlobal("fetch")`: respons valid, HTTP `503`, skema berubah, dan `TimeoutError` | 4 kasus lulus (tanpa melempar galat) | 4/4 lulus | ✅ Lulus |
| [`tests/api/akses-kos.test.ts`](tests/api/akses-kos.test.ts) | `DELETE /api/v1/kos/{id}` (tamu `401`, IDOR `404`, pemilik `204`, `ADMIN` `204`) & `GET /api/v1/pengguna` (tamu `401`, `PENGGUNA` `403`, `ADMIN` `200`) | 7 kasus kontrol akses lulus | 7/7 lulus | ✅ Lulus |
| [`tests/aksi/hapus-kos.test.ts`](tests/aksi/hapus-kos.test.ts) | Pemanggilan langsung Server Action `hapusKos`: tanpa sesi, pengguna lain (IDOR), dan pemilik sah | 3 kasus lulus (data tetap aman pada IDOR/tanpa sesi) | 3/3 lulus | ✅ Lulus |
| [`tests/api/kos-idor.test.ts`](tests/api/kos-idor.test.ts) | Regresi IDOR `PATCH /api/v1/kos/[id]`: tanpa sesi `401`, Budi (`PENGGUNA`) `404` dengan filter `pemilikId`, `ADMIN` `200` lintas pemilik | 3 kasus lulus + log `akses_ditolak` | 3/3 lulus | ✅ Lulus |

### 6. Tautan Dokumentasi Teknis & Bukti Milestone 3
- **Spesifikasi OpenAPI 3.1:** [`docs/api/openapi.yaml`](docs/api/openapi.yaml)
- **Dokumentasi Keamanan, Matriks Akses, Risiko OWASP, & Risiko Residual:** [`docs/keamanan.md`](docs/keamanan.md)
- **Bukti Pengujian Keamanan (Sebelum & Sesudah):** [`docs/bukti/`](docs/bukti/) (`a01-*`, `a02-*`, `a03-*`, `a05-sql-*`, `a05-xss-*.png`, `a07-*`, `a09-sesudah.txt`)
- **Laporan Praktikum Pendukung:** [`modul-08.md`](docs/praktikum/modul-08.md), [`modul-09.md`](docs/praktikum/modul-09.md), [`modul-10.md`](docs/praktikum/modul-10.md), dan [`modul-11.md`](docs/praktikum/modul-11.md)


### 7. Integrasi Kriptografi Kunci Publik & Manajemen Kunci (Kriptografi Tugas 3 — v0.3)
- **Mekanisme Kunci Publik (Bagian A):** Penandatanganan dan verifikasi *fail-closed* **Sertifikat Keaslian Data Kos** berbasis **Ed25519 (RFC 8032)** + sidik jari kunci publik **SHA-256 SPKI DER** pada alur utama (`/kos/[id]`, `GET /api/v1/kos/{id}/sertifikat`, `POST /api/v1/kos/{id}/sertifikat/verifikasi`, [`lib/kripto/tanda-tangan.ts`](lib/kripto/tanda-tangan.ts)).
- **Manajemen Siklus Hidup Kunci (Bagian B):** Pembangkitan pasangan kunci Ed25519, pembungkusan kunci privat menggunakan **AES-256-GCM + HKDF-SHA256** (`AAD = kosibu:kid:<kid>`), registri kunci publik (`GET /api/v1/kripto/kunci-publik`), rotasi terjadwal *zero-downtime* (`POST /api/v1/kripto/kunci/rotasi`), dan penanganan kompromi kunci darurat (`POST /api/v1/kripto/kunci/kompromi`, panel `ADMIN` pada `/dasbor`, [`lib/kripto/manajemen-kunci.ts`](lib/kripto/manajemen-kunci.ts)).
- **Dokumentasi & Pengujian Kriptografi (13 Uji Otomatis Vitest, total 9 berkas / 50 uji lulus):**
  - Rancangan, tabel peran kunci, diagram alur data, dan hasil uji: [`docs/kriptografi/tugas-03.md`](docs/kriptografi/tugas-03.md)
  - Keputusan desain & perbandingan alternatif + benchmark: [`KEPUTUSAN.md`](KEPUTUSAN.md)
  - Catatan penggunaan AI: [`AI_LOG.md`](AI_LOG.md)
  - Berkas uji: [`tests/kripto/tanda-tangan-kos.test.ts`](tests/kripto/tanda-tangan-kos.test.ts) (7/7 lulus) & [`tests/kripto/manajemen-kunci.test.ts`](tests/kripto/manajemen-kunci.test.ts) (6/6 lulus)

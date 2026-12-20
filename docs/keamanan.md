# Dokumen Keamanan dan Matriks Akses — Kosibu

Dokumen ini mendefinisikan kebijakan autentikasi, matriks akses berbasis peran (*Role-Based Access Control* / RBAC), aturan kepemilikan objek (*object-level ownership*), serta tabel risiko OWASP Top 10:2025 beserta bukti verifikasinya pada produk **Kosibu**.

---

## 1. Peran Pengguna

- **`Tamu`**: Pengunjung tanpa sesi login aktif.
- **`PENGGUNA`**: Pemilik atau pengelola kos biasa. Setiap akun baru yang mendaftar melalui `/daftar` selalu memperoleh peran `PENGGUNA` (`defaultValue: "PENGGUNA"`, `input: false`).
- **`ADMIN`**: Pengelola utama sistem Kosibu. Akun `ADMIN` tidak pernah dibuat lewat formulir pendaftaran publik, melainkan dinaikkan secara eksplisit melalui skrip server `prisma/jadikan-admin.ts`.

---

## 2. Matriks Akses (`resource:aksi`)

Prinsip yang ditegakkan pada `lib/otorisasi.ts`:
- **Deny by default:** Izin yang tidak tercantum dalam tabel otomatis ditolak.
- **Least privilege:** Setiap peran hanya mendapat izin minimum sesuai fungsinya.

| Izin (`resource:aksi`) | Deskripsi Aksi pada Kosibu | Tamu | PENGGUNA | ADMIN |
| :--- | :--- | :-: | :-: | :-: |
| `kos:lihat-publik` | Melihat katalog kos publik (`/kos`, `GET /api/v1/kos`, detail & ulasan publik) | Ya | Ya | Ya |
| `cuaca:lihat` | Melihat suhu sekitar kampus (`GET /api/v1/cuaca` & `KartuCuaca`) | Ya | Ya | Ya |
| `kos:lihat-milik` | Melihat daftar properti kos dalam cakupan dasbor pribadi (`/dasbor`) | 401 | Ya | Ya |
| `kos:buat` | Menambah data kos baru (`/tambah`, Server Action `buatKos`, `POST /api/v1/kos`) | 401 | Ya | Ya |
| `kos:ubah-milik` | Mengubah data kos milik sendiri (`PATCH /api/v1/kos/{id}`, Server Action `ubahKos`) | 401 | Ya | Ya |
| `kos:hapus-milik` | Menghapus data kos milik sendiri (`DELETE /api/v1/kos/{id}`, Server Action `hapusKos`) | 401 | Ya | Ya |
| `kos:kelola-semua` | Mengubah atau menghapus data kos milik pengguna lain (`/api/v1/kos/{id}`) | 401 | 404 | Ya |
| `ulasan:buat` | Menambahkan ulasan penyewa pada suatu kos | 401 | Ya | Ya |
| `pengguna:lihat` | Melihat daftar seluruh akun pengguna (`GET /api/v1/pengguna`) | 401 | 403 | Ya |
| `pengguna:ubah-peran` | Mengubah peran akun pengguna lain | 401 | 403 | Ya |

---

## 3. Aturan Kepemilikan Objek & Kode Status Penolakan

- **Kolom Pemilik:** `pemilikId` pada model `Kos` (`String?`, berelasi ke `User.id`, diindeks dengan `@@index([pemilikId])`). Nilainya selalu diisi dari `p.id` pada sesi server terverifikasi (`lib/dal.ts`), tidak pernah dibaca dari *body*, formulir, atau *query parameter*.
- **Cakupan Kueri (`cakupanKos(p)` & `PATCH /api/v1/kos/[id]`):**
  - Untuk `PENGGUNA`: mengembalikan `{ pemilikId: p.id }` sehingga kueri `findMany`, `findFirst`, `updateMany`, dan `deleteMany` hanya menyentuh kos miliknya sendiri.
  - Untuk `ADMIN`: memiliki izin `kos:kelola-semua` sehingga cakupan bernilai `{}` dan dapat mengelola seluruh properti kos, termasuk kos lama tanpa `pemilikId`.
- **Kode Status HTTP:**
  - **`401 Unauthorized`**: Belum masuk atau sesi tidak sah.
  - **`403 Forbidden`**: Sesi sah, tetapi peran tidak memiliki izin pada matriks RBAC.
  - **`404 Not Found`**: Objek tidak ada atau dimiliki oleh pengguna lain (mencegah kebocoran informasi / *ID enumeration*).

---

## 4. Tabel Risiko OWASP Top 10:2025, Kontrol, dan Bukti Verifikasi

Tabel berikut merangkum enam kategori risiko OWASP Top 10:2025 yang telah direproduksi, dimitigasi, dan diverifikasi pada lingkungan lokal (`http://localhost:3000`) menggunakan data sintetis `@contoh.test`.

| Kategori | Ancaman pada Produk Kosibu | Kontrol Mitigasi | Bukti Sebelum | Bukti Sesudah |
| :--- | :--- | :--- | :--- | :--- |
| **A01** Broken Access Control | Budi (`PENGGUNA`) mengubah `Kos` milik Ani lewat `PATCH /api/v1/kos/42` (IDOR) | `prisma.kos.updateMany` dengan klausa `where: { id, ...cakupan }` (`pemilikId: p.id` untuk `PENGGUNA`, `{}` untuk `ADMIN`), validasi `z.strictObject`, respons `404` | [`bukti/a01-sebelum.txt`](bukti/a01-sebelum.txt) (`200 OK`) | [`bukti/a01-sesudah.txt`](bukti/a01-sesudah.txt) (`404 Not Found`), [`tests/api/kos-idor.test.ts`](../tests/api/kos-idor.test.ts) (3/3 lulus) |
| **A05** Injection (SQL) | Payload `q=%' OR 1=1 -- ` pada `GET /api/v1/kos?q=` membocorkan data `Kos` dengan `tersedia = false` | Query builder terparameter `prisma.kos.findMany` (`contains`, `mode: "insensitive"`, `take: 50`) di `lib/dal/kos.ts` + validasi Zod `z.string().trim().max(50)`, tanpa `$queryRawUnsafe` | [`bukti/a05-sql-sebelum.txt`](bukti/a05-sql-sebelum.txt) (14 baris termasuk 3 `tersedia: false`, `id: 43`) | [`bukti/a05-sql-sesudah.txt`](bukti/a05-sql-sesudah.txt) (`{"data":[]}`) |
| **A05** Injection (XSS) | Payload `<img src=x onerror="alert('XSS ' + document.domain)">` di `kos.deskripsi` mengeksekusi JavaScript pada `/kos/42` | Render JSX aman `{kos.deskripsi}` dengan kelas `whitespace-pre-line` di `app/kos/[id]/page.tsx`, tanpa `dangerouslySetInnerHTML` | [`bukti/a05-xss-sebelum.png`](bukti/a05-xss-sebelum.png) (`<img>` aktif & memicu `alert("XSS localhost")`) | [`bukti/a05-xss-sesudah.png`](bukti/a05-xss-sesudah.png) (teks literal ter-escape, 0 dialog) |
| **A02** Security Misconfiguration | Empat security header (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) hilang dan `X-Powered-By: Next.js` bocor | `poweredByHeader: false` dan `headers()` pada `next.config.ts`; verifikasi otomatis lewat `scripts/cek-header.mjs`; audit secrets Git | [`bukti/a02-sebelum.txt`](bukti/a02-sebelum.txt) (4 `HILANG`, `BOCOR x-powered-by`, exit 1) | [`bukti/a02-sesudah.txt`](bukti/a02-sesudah.txt) (4 `OK`, tanpa `x-powered-by`, exit 0) |
| **A03** Software Supply Chain Failures | Dependensi rentan (`cross-spawn` critical, `next` & `semver` moderate, `effect` via `@prisma/config`/`prisma` high) | `package-lock.json` ter-commit, `npm audit fix` (tanpa `--force`), `npm ci`, `npm audit signatures`, triase temuan `--force` | [`bukti/a03-sebelum.txt`](bukti/a03-sebelum.txt) (6 temuan: 1 critical, 3 high, 2 moderate) | [`bukti/a03-sesudah.txt`](bukti/a03-sesudah.txt) (critical & moderate 0; 555/555 signatures valid; `next@16.5.3`; `effect` tertriase) |
| **A07** Authentication Failures | Serangan tebak kata sandi (*brute-force*) ke `/api/auth/sign-in/email` tidak dibatasi | `rateLimit` Better Auth di `lib/auth.ts` (`enabled: true`, `/sign-in/email`: maks 5 percobaan / 60 detik per IP) dan pesan galat netral seragam | [`bukti/a07-sebelum.txt`](bukti/a07-sebelum.txt) (`8×401`) | [`bukti/a07-sesudah.txt`](bukti/a07-sesudah.txt) (`5×401`, `3×429` dengan `x-retry-after: 60`) |
| **A09** Security Logging and Alerting Failures | Percobaan `login_gagal` dan `akses_ditolak` tidak meninggalkan jejak log terstruktur | `catatKejadian()` & `samarkanEmail()` di `lib/log-keamanan.ts` (satu baris `JSON.stringify` per kejadian), terpasang di `lib/auth.ts` `hooks.after` dan `app/api/v1/kos/[id]/route.ts` | Tidak ada baris log keamanan pada terminal server | [`bukti/a09-sesudah.txt`](bukti/a09-sesudah.txt) (5 baris `login_gagal` tersamar + 1 baris `akses_ditolak`, tanpa kata sandi/cookie) |

---

## 5. Risiko yang Belum Ditutup dan Rencana Tindak Lanjut

1. **`Strict-Transport-Security` (HSTS):** Belum dipasang pada lingkungan lokal HTTP (`localhost:3000`); dijadwalkan ditambahkan pada pekan 14 setelah Kosibu diakses melalui HTTPS.
2. **CSP Berbasis *Nonce*:** Saat ini memakai CSP statis dengan `'unsafe-inline'` agar kompatibel dengan Next.js 16 Cache Components dan `partialPrefetching`. Pertahanan berlapis terhadap *inline event handler* dapat ditingkatkan ke CSP berbasis *nonce* di `proxy.ts` jika seluruh rute siap dirender dinamis.
3. **Penyimpanan *Rate Limit* Terdistribusi:** Penyimpanan bawaan Better Auth adalah memori proses tunggal (hitungan ter-reset saat server dimulai ulang dan tidak terbagi lintas replika). Untuk produksi multi-instance, penyimpanan *rate limit* perlu dipindahkan ke basis data atau Redis.
4. **Temuan `effect <=3.22.0` (via `@prisma/config` → `prisma`):** Merupakan dependensi konfigurasi/CLI Prisma 7 (tidak memproses masukan pengguna di runtime HTTP). Perbaikan otomatis `npm audit fix --force` akan menurunkan versi ke `prisma@6.12.0` (*breaking change*). Tindak lanjut: memantau rilis patch resmi Prisma 7 yang memperbarui dependensi `effect` lalu mengulang `npm ci` dan `npm audit`.
5. **Validasi Header `Origin` (CSRF Lapis Tambahan):** Route Handler mutasi berbasis cookie sesi dapat diperkuat lebih lanjut dengan pemeriksaan header `Origin` terhadap host yang diizinkan.


---

## 6. Progress Milestone 3 (v0.3) — Ringkasan Autentikasi, Alasan Mitigasi, dan Laporan Pengujian Keamanan

### a. Ringkasan Konfigurasi Autentikasi dan Pertahanan Berlapis
- **Pustaka & Penyimpanan Sesi:** `better-auth@1.7.30` pada [`lib/auth.ts`](../lib/auth.ts) dengan adaptor Prisma 7 PostgreSQL (`model User`, `Session`, `Account`, `Verification` pada `prisma/schema.prisma`). Sesi disimpan di sisi server (masa berlaku 7 hari) dan dikirim ke peramban lewat cookie `better-auth.session_token` beratribut `HttpOnly` (dan `Secure` di produksi).
- **Kata Sandi & Proteksi Eskalasi Peran:** Hash kata sandi menggunakan `scrypt` bawaan Better Auth (`minPasswordLength: 8`, `maxPasswordLength: 128`). Kolom `user.role` memakai `defaultValue: "PENGGUNA"` dan `input: false` sehingga pendaftaran publik tidak pernah dapat menyuntikkan peran `ADMIN`. Promosi `ADMIN` hanya dijalankan dari skrip server [`prisma/jadikan-admin.ts`](../prisma/jadikan-admin.ts).
- **Pertahanan Berlapis (Anti Bypass `proxy.ts` / CVE-2025-29927):** [`proxy.ts`](../proxy.ts) hanya berperan sebagai pengalihan UX awal untuk `/dasbor` dan `/tambah`. Seluruh pemeriksaan autentikasi, izin RBAC (`boleh()`), dan kepemilikan (`pemilikId`) tetap ditegakkan secara mandiri di sisi server pada Data Access Layer ([`lib/dal.ts`](../lib/dal.ts)), seluruh Route Handlers (`/api/v1/kos`, `/api/v1/kos/[id]`, `/api/v1/pengguna`), serta seluruh Server Actions (`app/dasbor/actions.ts`, `app/kos/actions.ts`, `app/actions.ts`).

### b. Alasan Pemilihan Mitigasi Tiap Kategori OWASP
- **A01 (`updateMany` + `pemilikId` + respons `404` + `z.strictObject`):** Memasukkan filter kepemilikan langsung ke klausa `WHERE` mencegah *race condition* (TOCTOU) dan *object-level bypass*; respons `404` mencegah *ID enumeration*; `z.strictObject` menutup *mass assignment* properti asing seperti `pemilikId`.
- **A05 (Prisma query builder + JSX escaping):** Kueri terparameter memisahkan data dari sintaks SQL secara mutlak tanpa `$queryRawUnsafe`, sedangkan rendering JSX standar React + `whitespace-pre-line` menghilangkan risiko Stored XSS tanpa mengorbankan format baris baru.
- **A02 (CSP statis di `next.config.ts` + `poweredByHeader: false`):** Mempertahankan kompatibilitas Next.js 16 Cache Components (`use cache` & `partialPrefetching`) sembari menutup *clickjacking* (`frame-ancestors 'none'`), *MIME sniffing* (`nosniff`), `object-src 'none'`, dan menyembunyikan identitas framework.
- **A03 (`npm audit fix` tanpa `--force` + `npm ci` + `npm audit signatures`):** Menutup kerentanan `critical`/`moderate` secara aman tanpa *breaking downgrade* pada Prisma 7, memastikan keutuhan lockfile, dan memverifikasi tanda tangan kriptografis seluruh 555 paket.
- **A07 (`rateLimit` 5 percobaan/60 detik per IP + pesan galat seragam):** Menghambat *brute-force* dan *account enumeration* pada `/api/auth/sign-in/email` tanpa mengganggu pengguna sah.
- **A09 (`catatKejadian` JSON satu baris + `samarkanEmail`):** Mencegah *log injection* (karakter newline di-escape oleh `JSON.stringify`) dan menjamin tidak ada kata sandi, token sesi, cookie, atau email utuh yang bocor ke log server.

### c. Laporan Pengujian Keamanan Milestone 3 (v0.3)
Seluruh pengujian dilaksanakan pada lingkungan lokal (`http://localhost:3000` dan basis data uji `produk_test`) menggunakan akun dan data sintetis (`@contoh.test`).

| No | Kategori / Skenario Pengujian | Metode / Alat | Hasil yang Diharapkan | Hasil Aktual | Status |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 1 | Akses tanpa sesi ke `DELETE /api/v1/kos/{id}`, `PATCH /api/v1/kos/{id}`, `GET /api/v1/pengguna` | Vitest (`akses-kos.test.ts`, `kos-idor.test.ts`) | Ditolak `401 Unauthorized` berformat Problem Details | Seluruhnya mengembalikan `401` | ✅ Lulus |
| 2 | Akses peran tidak sesuai (`PENGGUNA` memanggil `GET /api/v1/pengguna`) | Vitest (`akses-kos.test.ts`) | Ditolak `403 Forbidden`; `ADMIN` mendapat `200 OK` | `PENGGUNA` → `403`, `ADMIN` → `200` | ✅ Lulus |
| 3 | Akses objek milik pengguna lain / IDOR (`PATCH` & `DELETE /api/v1/kos/{id}` oleh `PENGGUNA` non-pemilik) | `curl` ([`a01-sesudah.txt`](bukti/a01-sesudah.txt)) & Vitest (`kos-idor.test.ts`, `akses-kos.test.ts`) | Ditolak `404 Not Found` (bukan `200`), data Ani tidak berubah; Ani & `ADMIN` tetap `200`/`204` | Budi → `404`, Ani → `200`, `ADMIN` → `200`/`204` | ✅ Lulus |
| 4 | Pemanggilan langsung Server Action `hapusKos` tanpa sesi dan oleh pengguna lain (IDOR) | Vitest (`hapus-kos.test.ts`) | Data tetap utuh di DB; hanya pemilik sah yang dapat menghapus | 3/3 kasus lulus (baris DB utuh pada tanpa sesi & IDOR) | ✅ Lulus |
| 5 | Injeksi SQL `q=%' OR 1=1 -- ` pada `GET /api/v1/kos?q=` | `curl` ([`a05-sql-sebelum.txt`](bukti/a05-sql-sebelum.txt) → [`a05-sql-sesudah.txt`](bukti/a05-sql-sesudah.txt)) | Data `tersedia: false` tidak bocor, hasil `{"data":[]}` | Mengembalikan `{"data":[]}` | ✅ Lulus |
| 6 | Stored XSS `<img src=x onerror="alert('XSS ' + document.domain)">` pada `/kos/42` | Browser ([`a05-xss-sebelum.png`](bukti/a05-xss-sebelum.png) → [`a05-xss-sesudah.png`](bukti/a05-xss-sesudah.png)) | Tidak ada dialog JS; payload tampil sebagai teks ter-escape | 0 dialog, `imgCount: 0`, teks tampil literal | ✅ Lulus |
| 7 | Pemeriksaan security headers & penghapusan `X-Powered-By` | `node scripts/cek-header.mjs` ([`a02-sesudah.txt`](bukti/a02-sesudah.txt)) | 4 header wajib `OK`, `x-powered-by` hilang, exit code `0` | 4 `OK`, tanpa `x-powered-by`, exit `0` | ✅ Lulus |
| 8 | Audit dependensi & verifikasi tanda tangan paket | `npm audit`, `npm ci`, `npm audit signatures` ([`a03-sesudah.txt`](bukti/a03-sesudah.txt)) | Kerentanan `critical`/`moderate` nol, 555/555 signatures valid | 0 critical, 0 moderate, 555/555 signatures valid, `next@16.5.3` | ✅ Lulus |
| 9 | *Brute-force* 8 percobaan login salah ke `/api/auth/sign-in/email` | `curl` ([`a07-sesudah.txt`](bukti/a07-sesudah.txt)) | 5× `401` lalu 3× `429 Too Many Requests` + `x-retry-after` | 5× `401`, 3× `429` (`x-retry-after: 60`) | ✅ Lulus |
| 10 | Pencatatan kejadian `login_gagal` dan `akses_ditolak` tanpa data sensitif | Log server ([`a09-sesudah.txt`](bukti/a09-sesudah.txt)) | Baris JSON memuat `waktu`, `jenis`, `email` tersamar/`userId`, tanpa kata sandi/cookie | 5 baris `login_gagal` (`b***@contoh.test`) + 1 baris `akses_ditolak` | ✅ Lulus |

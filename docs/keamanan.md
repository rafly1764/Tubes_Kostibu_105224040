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

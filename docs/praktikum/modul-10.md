# Dokumen Teknis Modul 10 — Autentikasi dan Otorisasi

Nama/NIM   : Muhammad Rafly / 105224040  
Repositori : https://github.com/rafly1764/Tubes_Kostibu_105224040  
Pustaka    : `better-auth@1.7.30`

---

## 1. Rancangan Autentikasi

### a. Metode Masuk, Strategi Sesi, Masa Berlaku, dan Atribut Cookie Sesi
- **Metode Masuk:** Autentikasi berbasis **email dan kata sandi** (`emailAndPassword: { enabled: true }`) yang dikelola oleh **Better Auth `1.7.30`** pada [`lib/auth.ts`](../../lib/auth.ts) dengan adaptor Prisma 7 (`prismaAdapter(prisma, { provider: "postgresql" })`) dan endpoint gabungan [`app/api/auth/[...all]/route.ts`](../../app/api/auth/%5B...all%5D/route.ts). Alur pendaftaran, masuk, dan keluar di antarmuka diproses melalui Server Action pada [`app/(auth)/actions.ts`](../../app/(auth)/actions.ts) dengan plugin `nextCookies()` sebagai elemen terakhir `plugins` agar cookie sesi otomatis terpasang dari Server Action.
- **Strategi Sesi & Masa Berlaku:** Sesi disimpan di sisi server pada tabel PostgreSQL **`session`** (`model Session` di [`prisma/schema.prisma`](../../prisma/schema.prisma)) dengan masa berlaku bawaan **7 hari**. Karena sesi tersimpan di basis data, sesi dapat dicabut seketika dari server dengan menghapus baris sesi terkait (misalnya saat keluar atau perubahan peran).
- **Atribut Cookie Sesi:** Peramban hanya menerima token acak pada cookie **`better-auth.session_token`** dengan atribut **`HttpOnly`** (tidak dapat dibaca skrip JavaScript sisi klien untuk mencegah pencurian token lewat XSS) dan **`Secure`** pada lingkungan produksi (hanya dikirim melalui HTTPS), serta otomatis dihapus ketika pengguna memanggil aksi `keluar()`.
- **Pesan Galat Netral:** Pada aksi `masuk()`, baik kegagalan validasi Zod maupun kegagalan `isAPIError(e)` dari Better Auth selalu mengembalikan pesan netral `"Email atau kata sandi salah."` agar penyerang tidak dapat membedakan email terdaftar dari email yang belum terdaftar (*account enumeration*).

### b. Algoritma *Hash* Kata Sandi dan Batas Panjang
- **Algoritma *Hash*:** Better Auth secara bawaan menggunakan **`scrypt`** dengan *salt* acak unik per pengguna (disimpan pada tabel `account`), sesuai rekomendasi *OWASP Password Storage Cheat Sheet* karena bersifat lambat secara komputasi (*memory-hard*) sehingga tahan terhadap serangan *brute-force* maupun *rainbow table*. Aplikasi tidak menulis fungsi *hashing* manual maupun menggunakan fungsi cepat seperti MD5/SHA-256.
- **Batas Panjang Kata Sandi:** Dikonfigurasi secara eksplisit pada `lib/auth.ts` dan skema Zod `SkemaDaftar` dengan panjang minimum **8 karakter** dan maksimum **128 karakter** (`minPasswordLength: 8`, `maxPasswordLength: 128`).

### c. Pembuatan Akun `ADMIN` dan Proteksi Kolom `role`
- **Pembuatan Akun `ADMIN`:** Akun `ADMIN` tidak pernah dapat dibuat melalui formulir pendaftaran publik `/daftar`. Promosi peran dilakukan secara eksplisit di sisi server oleh operator menggunakan skrip [`prisma/jadikan-admin.ts`](../../prisma/jadikan-admin.ts):
  ```bash
  npx tsx prisma/jadikan-admin.ts admin@contoh.test
  ```
- **Alasan `role` Tidak Dapat Diisi dari Input Pengguna:** Pada [`lib/auth.ts`](../../lib/auth.ts), atribut `user.additionalFields.role` dikonfigurasi dengan `type: ["PENGGUNA", "ADMIN"]`, `defaultValue: "PENGGUNA"`, dan **`input: false`**. Pengaturan `input: false` memaksa endpoint `/api/auth/sign-up/email` mengabaikan properti `role` apabila penyerang mencoba menyuntikkan `"role": "ADMIN"` secara langsung melalui `curl` (*mass assignment* / eskalasi hak istimewa). Lapisan tambahan juga diterapkan di `SkemaDaftar` (Zod membuang kunci ekstra di luar `name`, `email`, `password`) serta di `lib/dal.ts` yang memetakan setiap nilai selain `"ADMIN"` menjadi `"PENGGUNA"`.

---

## 2. Matriks Akses

### a. Tabel Izin `resource:aksi` (Salinan juga tersimpan di [`docs/keamanan.md`](../keamanan.md))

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

Matriks diimplementasikan sebagai data terpusat tanpa dependensi server di [`lib/otorisasi.ts`](../../lib/otorisasi.ts) memakai prinsip *deny by default* dan *least privilege*. Salah ketik nama izin (seperti `"kos:hapuss"`) langsung ditolak saat kompilasi oleh TypeScript (`npx tsc --noEmit`).

### b. Aturan Kepemilikan Objek dan Kode Status Penolakan
- **Kolom Kepemilikan:** Model `Kos` pada [`prisma/schema.prisma`](../../prisma/schema.prisma) menambahkan kolom `pemilikId String?` dengan relasi `pemilik User? @relation(fields: [pemilikId], references: [id], onDelete: Cascade)` dan indeks `@@index([pemilikId])`. Nilai `pemilikId` selalu diisi dari `p.id` sesi server di `buatKosMilik()` (`lib/layanan/kos.ts`), bukan dari input klien.
- **Filter Kepemilikan di Kueri (`cakupanKos(p)`):** Bagi peran `PENGGUNA`, `cakupanKos(p)` mengembalikan `{ pemilikId: p.id }` sehingga kueri Prisma (`findMany`, `findFirst`, `updateMany`, `deleteMany`) hanya menyentuh kos miliknya sendiri. Bagi `ADMIN` (yang memiliki izin `kos:kelola-semua`), `cakupanKos(p)` mengembalikan `{}` sehingga seluruh kos—termasuk data kos lama tanpa `pemilikId`—dapat dikelola.
- **Semantik Kode Status Penolakan:**
  - **`401 Unauthorized`**: Belum masuk atau sesi tidak sah.
  - **`403 Forbidden`**: Sesi sah, tetapi peran tidak memiliki izin pada matriks RBAC.
  - **`404 Not Found`**: Objek tidak ada atau berada di luar cakupan kepemilikan pengguna (menghindari konfirmasi keberadaan ID milik pengguna lain).

---

## 3. Penegakan di Server

### a. Daftar Pintu Masuk dan Lapisan Pemeriksaan

| Jenis Pintu Masuk | Path / Berkas | Pemeriksaan Sesi | Pemeriksaan Izin (`boleh`) | Pemeriksaan Kepemilikan (`cakupanKos`) | Respons Penolakan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Halaman Terproteksi | `/dasbor` (`app/dasbor/page.tsx`) | `sesiWajib()` di dalam `<Suspense>` | — (tampilan daftar milik) | `daftarKosMilik(p)` (`where: cakupanKos(p)`) | `redirect("/masuk")` |
| Halaman Autentikasi | `/masuk`, `/daftar` (`app/(auth)/*`) | Publik (tidak masuk matcher `proxy.ts`) | — | — | Pesan galat netral |
| Server Action | `buatKos` (`app/dasbor/actions.ts`), `tambahKos` (`app/actions.ts`) | `ambilSesi()` di baris awal | `boleh(p, "kos:buat")` | `pemilikId: p.id` dari sesi pada `buatKosMilik` | `{ pesan: "Silakan masuk terlebih dahulu." }` / `"Akses ditolak."` |
| Server Action | `hapusKos` (`app/dasbor/actions.ts`, `app/kos/actions.ts`, `app/actions.ts`) | `ambilSesi()` di baris awal | — (pemilik atau `ADMIN`) | `hapusKosMilik(p, id)` (`deleteMany` + `cakupanKos(p)`) | `"Silakan masuk terlebih dahulu."` / `"Kos tidak ditemukan."` |
| Server Action | `ubahKos` (`app/kos/actions.ts`, `app/actions.ts`) | `ambilSesi()` di baris awal | — (pemilik atau `ADMIN`) | `updateMany` dengan `{ id, ...cakupanKos(p) }` | `"Silakan masuk terlebih dahulu."` / `"Kos tidak ditemukan."` |
| Server Action | `tambahUlasan` (`app/kos/actions.ts`) | `ambilSesi()` di baris awal | — (pengguna terautentikasi) | — | `"Silakan masuk terlebih dahulu untuk mengulas."` |
| Route Handler | `POST /api/v1/kos` (`app/api/v1/kos/route.ts`) | `ambilSesi()` | `boleh(p, "kos:buat")` | `buatKosMilik(p, hasil.data)` (`pemilikId: p.id`) | `401`, `403`, `400`, `422`, `409` (`application/problem+json`) |
| Route Handler | `PATCH /api/v1/kos/{id}` (`app/api/v1/kos/[id]/route.ts`) | `ambilSesi()` | — (pemilik atau `ADMIN`) | `updateMany({ where: { id, ...cakupanKos(p) } })` | `401`, `400`, `422`, `404`, `409` (`application/problem+json`) |
| Route Handler | `DELETE /api/v1/kos/{id}` (`app/api/v1/kos/[id]/route.ts`) | `ambilSesi()` | — (pemilik atau `ADMIN`) | `findFirst` & `hapusKosMilik` dengan `cakupanKos(p)` | `401`, `400`, `404`, `409` (`application/problem+json`) |
| Route Handler | `GET /api/v1/pengguna` (`app/api/v1/pengguna/route.ts`) | `ambilSesi()` | `boleh(p, "pengguna:lihat")` | — (khusus `ADMIN`, DTO minimal tanpa sandi/token) | `401`, `403` (`application/problem+json`) |

### b. Peran `proxy.ts` dan Hasil Uji Cookie Palsu
Berkas [`proxy.ts`](../../proxy.ts) di akar proyek (konvensi Next.js 16) hanya berfungsi sebagai **pengalihan optimistik** untuk rute `matcher: ["/dasbor/:path*", "/admin/:path*"]` tanpa menyertakan `/masuk`, `/daftar`, atau `/api/auth`, dan tanpa mengakses basis data. Karena `getSessionCookie(request)` hanya memeriksa keberadaan cookie—bukan keabsahan sesi—pengamanan sebenarnya tetap berada pada `lib/dal.ts`, Server Action, dan Route Handler.

**Hasil Pengujian Cookie Palsu pada `/dasbor`:**
```text
GET /dasbor (tanpa cookie)
-> HTTP 307 Temporary Redirect, Location: /masuk   (dialihkan optimistik oleh proxy.ts)

GET /dasbor (Header: Cookie: better-auth.session_token=palsu)
-> proxy.ts meloloskan permintaan karena cookie ditemukan,
   tetapi sesiWajib() pada lib/dal.ts memverifikasi sesi ke PostgreSQL,
   mendapati sesi null, dan tetap mengalihkan ke /masuk (NEXT_REDIRECT;replace;/masuk)
   tanpa menampilkan satu pun data kos.
```

---

## 4. Bukti Uji Akses Tidak Sah

### a. Tabel Skenario Uji (Vitest & Pengujian Manual HTTP)

| No | Jenis Uji | Peran / Sesi | Permintaan / Aksi | Status / Pesan Diharapkan | Status / Pesan Aktual | Hasil |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: |
| 1 | Vitest (`akses-kos.test.ts`) | Tamu (`null`) | `DELETE /api/v1/kos/{id}` | `401` | `401` | Lulus |
| 2 | Vitest (`akses-kos.test.ts`) | `PENGGUNA` B (IDOR) | `DELETE /api/v1/kos/{id}` milik A | `404` | `404` | Lulus |
| 3 | Vitest (`akses-kos.test.ts`) | `PENGGUNA` A (pemilik) | `DELETE /api/v1/kos/{id}` milik A | `204` | `204` | Lulus |
| 4 | Vitest (`akses-kos.test.ts`) | `ADMIN` | `DELETE /api/v1/kos/{id}` milik A | `204` | `204` | Lulus |
| 5 | Vitest (`akses-kos.test.ts`) | Tamu (`null`) | `GET /api/v1/pengguna` | `401` | `401` | Lulus |
| 6 | Vitest (`akses-kos.test.ts`) | `PENGGUNA` A | `GET /api/v1/pengguna` | `403` | `403` | Lulus |
| 7 | Vitest (`akses-kos.test.ts`) | `ADMIN` | `GET /api/v1/pengguna` | `200` | `200` | Lulus |
| 8 | Vitest (`hapus-kos.test.ts`) | Tamu (`null`) | Server Action `hapusKos(id)` langsung | `"Silakan masuk terlebih dahulu."`, sisa DB `1` | `"Silakan masuk terlebih dahulu."`, sisa DB `1` | Lulus |
| 9 | Vitest (`hapus-kos.test.ts`) | `PENGGUNA` B (IDOR) | Server Action `hapusKos(id)` milik A | `"Kos tidak ditemukan."`, sisa DB `1` | `"Kos tidak ditemukan."`, sisa DB `1` | Lulus |
| 10 | Vitest (`hapus-kos.test.ts`) | `PENGGUNA` A (pemilik) | Server Action `hapusKos(id)` milik A | `"Kos dihapus."`, sisa DB `0` | `"Kos dihapus."`, sisa DB `0` | Lulus |
| 11 | HTTP / `curl` | Tanpa cookie | `GET /api/v1/pengguna` | `401` (`application/problem+json`) | `401` (`application/problem+json`) | Lulus |
| 12 | HTTP / `curl` | Sesi `PENGGUNA` A | `GET /api/v1/pengguna` | `403` (`application/problem+json`) | `403` (`application/problem+json`) | Lulus |
| 13 | HTTP / `curl` | Sesi `ADMIN` | `GET /api/v1/pengguna` | `200` (`application/json`, DTO minimal) | `200` (`application/json`, tanpa sandi/token) | Lulus |
| 14 | Injeksi Peran | Tamu (`role: "ADMIN"`) | `POST /api/auth/sign-up/email` | Ditolak atau tersimpan `PENGGUNA` | Tersimpan di DB dengan `role: "PENGGUNA"` | Lulus |

### b. Keluaran `npx vitest run` (Seluruh Uji Lulus)
```text
 RUN  v5.1.2 D:/PEM WEB/Tubes/kosibu

 ✓ tests/api/akses-kos.test.ts > DELETE /api/v1/kos/{id} > tanpa sesi menghasilkan 401 438ms
 ✓ tests/api/akses-kos.test.ts > DELETE /api/v1/kos/{id} > pengguna lain (IDOR) menghasilkan 404 41ms
 ✓ tests/api/akses-kos.test.ts > DELETE /api/v1/kos/{id} > pemilik menghasilkan 204 22ms
 ✓ tests/api/akses-kos.test.ts > DELETE /api/v1/kos/{id} > admin menghasilkan 204 29ms
 ✓ tests/api/akses-kos.test.ts > GET /api/v1/pengguna > sesi null menghasilkan 401 23ms
 ✓ tests/api/akses-kos.test.ts > GET /api/v1/pengguna > sesi { id: 'uji-a', peran: 'PENGGUNA' } menghasilkan 403 21ms
 ✓ tests/api/akses-kos.test.ts > GET /api/v1/pengguna > sesi { id: 'uji-admin', peran: 'ADMIN' } menghasilkan 200 28ms
 ✓ tests/aksi/hapus-kos.test.ts > Server Action hapusKos dipanggil langsung > tanpa sesi 450ms
 ✓ tests/aksi/hapus-kos.test.ts > Server Action hapusKos dipanggil langsung > pengguna lain (IDOR) 30ms
 ✓ tests/aksi/hapus-kos.test.ts > Server Action hapusKos dipanggil langsung > pemilik 22ms
 ✓ tests/api/kos.test.ts (7 tests)
 ✓ tests/api/kos-id.test.ts (11 tests)
 ✓ tests/eksternal/cuaca.test.ts (4 tests)
 ✓ tests/api/cuaca.test.ts (2 tests)

 Test Files  6 passed (6)
      Tests  34 passed (34)
```
*(Seluruh **10 uji akses tidak sah Modul 10** dan **24 uji API/layanan Modul 9** lulus 100%, serta pemeriksaan `npx tsc --noEmit` dan `npm run lint` bersih tanpa galat).*

### c. Keluaran Uji Regresi IDOR (Saat Filter Kepemilikan Dilepas Sementara)
Ketika fungsi `cakupanKos()` pada `lib/otorisasi.ts` diubah sementara menjadi `() => ({})`, kedua pengujian IDOR (Route Handler maupun Server Action) langsung gagal:
```text
 ✓ tests/api/akses-kos.test.ts > DELETE /api/v1/kos/{id} > tanpa sesi menghasilkan 401 451ms
 × tests/api/akses-kos.test.ts > DELETE /api/v1/kos/{id} > pengguna lain (IDOR) menghasilkan 404 61ms
   → expected 204 to be 404 // Object.is equality
 ...
 × tests/aksi/hapus-kos.test.ts > Server Action hapusKos dipanggil langsung > pengguna lain (IDOR) 47ms
   → expected 'Kos dihapus.' to be 'Kos tidak ditemukan.' // Object.is equality

 FAIL  tests/aksi/hapus-kos.test.ts > Server Action hapusKos dipanggil langsung > pengguna lain (IDOR)
AssertionError: expected 'Kos dihapus.' to be 'Kos tidak ditemukan.' // Object.is equality

 FAIL  tests/api/akses-kos.test.ts > DELETE /api/v1/kos/{id} > pengguna lain (IDOR) menghasilkan 404
AssertionError: expected 204 to be 404 // Object.is equality

 Test Files  2 failed (2)
      Tests  2 failed | 8 passed (10)
```
Setelah `cakupanKos()` dikembalikan semula, seluruh 10/10 uji akses tidak sah (dan 34/34 total uji) kembali lulus.

### d. Keluaran Pengujian `curl` (`401`, `403`, `200`) dan Uji Injeksi `role=ADMIN`

**1. `GET /api/v1/pengguna` — Tanpa Sesi (`401`), Sesi `PENGGUNA` (`403`), dan Sesi `ADMIN` (`200`):**
```http
# 1) Tanpa cookie sesi
$ curl -i http://localhost:3000/api/v1/pengguna
HTTP/1.1 401 Unauthorized
content-type: application/problem+json

{"type":"about:blank","title":"Unauthorized","status":401,"detail":"Silakan masuk terlebih dahulu."}

# 2) Cookie sesi PENGGUNA (a@contoh.test) — nilai cookie disamarkan
$ curl -i http://localhost:3000/api/v1/pengguna -H "Cookie: better-auth.session_token=<REDACTED>"
HTTP/1.1 403 Forbidden
content-type: application/problem+json

{"type":"about:blank","title":"Forbidden","status":403,"detail":"Peran Anda tidak memiliki izin ini."}

# 3) Cookie sesi ADMIN (admin@contoh.test) — nilai cookie disamarkan
$ curl -i http://localhost:3000/api/v1/pengguna -H "Cookie: better-auth.session_token=<REDACTED>"
HTTP/1.1 200 OK
content-type: application/json

{"data":[{"id":"Jt4mzPaCZCzHl2OR9V7C2Z41SEZ607zp","name":"Pengguna A","email":"a@contoh.test","role":"PENGGUNA"},{"id":"oy2sSibv6xrtVaSBw7Ofy5xsLVfqQhR1","name":"Pengguna B","email":"b@contoh.test","role":"PENGGUNA"},{"id":"2nJ1a7R8E91ozMa0pWB4Bws3kzo3UV0M","name":"Admin Uji","email":"admin@contoh.test","role":"ADMIN"},{"id":"D9IT3YOfVdftw5yaZX6opCirsXRGMtRx","name":"Penyusup","email":"penyusup@contoh.test","role":"PENGGUNA"}]}
```

**2. Uji Injeksi Peran `role=ADMIN` dan Promosi Admin via Skrip:**
```text
# Promosi admin melalui skrip server:
$ npx tsx prisma/jadikan-admin.ts admin@contoh.test
Peran diperbarui: { email: 'admin@contoh.test', role: 'ADMIN' }

# Uji injeksi role=ADMIN pada endpoint pendaftaran:
$ curl -i -X POST http://localhost:3000/api/auth/sign-up/email \
  -H "Content-Type: application/json" -H "Origin: http://localhost:3000" \
  -d '{"name":"Penyusup","email":"penyusup@contoh.test","password":"rahasia-uji-123","role":"ADMIN"}'
HTTP/1.1 200 OK
{"token":"<REDACTED>","user":{"name":"Penyusup","email":"penyusup@contoh.test","emailVerified":false,"image":null,"role":"PENGGUNA","id":"D9IT3YOfVdftw5yaZX6opCirsXRGMtRx"}}

# Verifikasi langsung pada tabel PostgreSQL "user":
[ { email: 'penyusup@contoh.test', role: 'PENGGUNA' } ]
```
*(Seluruh nilai cookie sesi, `BETTER_AUTH_SECRET`, dan `DATABASE_URL` tidak dicantumkan maupun di-commit).*

---

## 5. Keputusan Teknis

### a. Pemilihan Better Auth 1.x Dibanding Auth.js v5 dan Konsekuensinya bagi Produk
Kosibu memilih **Better Auth 1.x (`better-auth@1.7.30`)** dibanding Auth.js v5 (`next-auth@beta`). Merujuk dokumentasi Better Auth dan panduan Modul 10, sejak September 2025 Auth.js berada di bawah pengelolaan tim Better Auth sementara Auth.js v5 masih berstatus *beta*, sedangkan Better Auth 1.x telah berstatus rilis stabil dan menyediakan integrasi resmi Next.js App Router (`toNextJsHandler` dan plugin `nextCookies()` untuk pemasangan cookie dari Server Action). Konsekuensi positif bagi produk bersama Kosibu adalah seluruh sesi pengguna tercatat di tabel `session` PostgreSQL melalui `prismaAdapter` sehingga pencabutan sesi instan di server (ketika pengguna keluar atau perannya diubah) berjalan langsung tanpa perlu mengelola daftar blokir JWT, *hashing* kata sandi otomatis memakai `scrypt` sesuai *OWASP Password Storage Cheat Sheet*, dan proteksi kolom `role` dapat dideklarasikan secara eksplisit dengan `input: false`.

### b. Strategi Sesi Basis Data dan Peran Optimistik `proxy.ts`
Merujuk dokumentasi resmi Next.js 16 (*How to implement authentication in Next.js* dan *How to think about data security in Next.js*) serta peringatan *"THIS IS NOT SECURE"* pada dokumentasi `getSessionCookie()` Better Auth, `proxy.ts` sengaja dibatasi hanya untuk pengalihan cepat berdasarkan keberadaan cookie pada `/dasbor/:path*` dan `/admin/:path*`. Insiden **CVE-2025-29927** menunjukkan bahwa otorisasi yang hanya bergantung pada *middleware*/*proxy* dapat ditembus apabila lapisan tersebut dilewati melalui manipulasi header. Oleh sebab itu, verifikasi sesi nyata (`auth.api.getSession`) dipusatkan pada Data Access Layer ([`lib/dal.ts`](../../lib/dal.ts) bertanda `server-only` dan dibungkus React `cache`), lalu ditegakkan ulang pada setiap Server Action dan Route Handler.

### c. Pemilihan Status `404 Not Found` Dibanding `403 Forbidden` untuk Objek Milik Pengguna Lain
Ketika `PENGGUNA` B mencoba mengubah (`PATCH`) atau menghapus (`DELETE`) data `Kos` milik `PENGGUNA` A, server mengembalikan **`404 Not Found`** (bukan `403 Forbidden`). Merujuk *OWASP A01:2025 Broken Access Control* dan *OWASP Authorization Cheat Sheet*, mengembalikan `403` untuk objek milik pengguna lain secara tidak langsung mengonfirmasi kepada penyerang bahwa ID kos tersebut memang ada di basis data (*ID enumeration*). Dengan menyatukan filter `{ id, ...cakupanKos(p) }` langsung pada kueri `findFirst`/`updateMany`/`deleteMany`, baik ID yang tidak ada maupun ID milik orang lain menghasilkan respons `404` yang identik sehingga tidak ada informasi kepemilikan yang bocor.

---

## 6. Kendala dan Penyelesaian

1. **Impor `server-only` pada `lib/prisma.ts` saat menjalankan `npx auth@latest generate`:**
   - *Penyebab:* CLI Better Auth memuat `lib/auth.ts` → `lib/prisma.ts` di luar lingkungan bundler server Next.js sehingga `import "server-only"` memicu galat.
   - *Penyelesaian:* Melepas sementara baris `import "server-only"` di `lib/prisma.ts` saat menjalankan `npx auth@latest generate`, lalu langsung mengembalikannya setelah `prisma/schema.prisma` selesai dibangkitkan.
2. **Prisma 7 tidak menjalankan `prisma generate` secara otomatis setelah `migrate dev`:**
   - *Penyebab:* Pada Prisma 7, `npx prisma migrate dev --name auth-dan-pemilik` hanya menerapkan SQL migrasi ke basis data pengembangan `produk` tanpa membangkitkan ulang klien TypeScript maupun memigrasi `produk_test`.
   - *Penyelesaian:* Menjalankan `npx prisma generate` secara eksplisit serta menerapkan migrasi ke basis data uji melalui `npm run db:test` (`dotenv -e .env.test -- prisma migrate deploy`).
3. **Pengujian Modul 9 (`kos.test.ts` dan `kos-id.test.ts`) perlu penyesuaian tiruan sesi setelah Route Handler diproteksi:**
   - *Penyebab:* Setelah `POST /api/v1/kos`, `PATCH /api/v1/kos/{id}`, dan `DELETE /api/v1/kos/{id}` mewajibkan `ambilSesi()`, pengujian fungsional Modul 9 memanggil `headers()` di luar ruang lingkup permintaan Next.js.
   - *Penyelesaian:* Menambahkan `vi.mock("@/lib/dal", ...)` yang mengembalikan sesi uji pada `tests/api/kos.test.ts` dan `tests/api/kos-id.test.ts` sehingga seluruh 24 uji Modul 9 tetap lulus berdampingan dengan 10 uji akses tidak sah Modul 10.
4. **Urutan argumen `it.each` pada `tests/api/akses-kos.test.ts` sempat mencetak `NaN` pada label uji:**
   - *Penyebab:* Format `"%s menghasilkan %i"` membaca elemen indeks ke-1 (`Pengguna | null`) alih-alih indeks ke-2 (`status`).
   - *Penyelesaian:* Menyesuaikan urutan tuple menjadi `[nama, status, p]` sehingga label uji terbaca jelas (`pengguna lain (IDOR) menghasilkan 404`).

---

## 7. Catatan Pemanfaatan AI

- **Alat / Nama Agent:** Antigravity (Google DeepMind).
- **Perintah Utama (Ringkasan Prompt 1–7):**
  1. *Prompt 1:* Menyinkronkan branch `main`, membuat branch `praktikum/modul-10`, memasang `better-auth@1.7.30`, mencatat versi di `README.md`, serta menambahkan `BETTER_AUTH_SECRET` dan `BETTER_AUTH_URL` ke `.env`, `.env.test`, dan `.env.example`.
  2. *Prompt 2:* Membuat `lib/auth.ts` (`prismaAdapter`, `emailAndPassword`, `additionalFields.role` dengan `input: false`, `nextCookies()`), `app/api/auth/[...all]/route.ts`, membangkitkan skema Better Auth, menambahkan relasi `pemilikId` pada `Kos`, serta menjalankan migrasi Prisma 7 pada DB pengembangan dan uji.
  3. *Prompt 3:* Membangun Server Action `daftar`, `masuk`, `keluar` di `app/(auth)/actions.ts`, formulir `/masuk` & `/daftar`, `components/TombolKeluar.tsx` di `components/Header.tsx`, skrip `prisma/jadikan-admin.ts`, serta verifikasi pendaftaran 3 akun dan uji injeksi `role=ADMIN`.
  4. *Prompt 4:* Membuat `lib/otorisasi.ts`, `lib/dal.ts`, `proxy.ts`, memperluas `lib/layanan/kos.ts` dengan kueri berkepemilikan, dan membuat halaman `/dasbor` (`app/dasbor/page.tsx`).
  5. *Prompt 5:* Melindungi seluruh Server Action (`app/dasbor/actions.ts`, `app/kos/actions.ts`, `app/actions.ts`) dan Route Handler (`/api/v1/kos`, `/api/v1/kos/[id]`, `/api/v1/pengguna`), serta menguji `401`/`403`/`200` pada `/api/v1/pengguna`.
  6. *Prompt 6:* Membuat `tests/data-uji.ts`, `tests/api/akses-kos.test.ts`, dan `tests/aksi/hapus-kos.test.ts` (10 uji akses tidak sah), serta menjalankan uji regresi IDOR dengan melepas sementara `cakupanKos`.
  7. *Prompt 7:* Menyusun `docs/keamanan.md` dan `docs/praktikum/modul-10.md`, memverifikasi `git status` bebas kebocoran rahasia, lalu melakukan `commit` dan `push`.
- **Bagian yang Digunakan:** Seluruh berkas konfigurasi autentikasi, RBAC, DAL, `proxy.ts`, halaman `/masuk`, `/daftar`, `/dasbor`, pembaruan Route Handler & Server Action, skrip `prisma/jadikan-admin.ts`, berkas uji Vitest Modul 10, serta draf `docs/keamanan.md` dan `docs/praktikum/modul-10.md`.
- **Cara Memverifikasinya:**
  1. Menjalankan `npx vitest run` hingga seluruh **6 berkas uji / 34 kasus uji lulus (100%)**, termasuk **10 uji akses tidak sah Modul 10**.
  2. Menjalankan **uji regresi IDOR** dengan mengubah sementara `cakupanKos` menjadi `() => ({})` dan memastikan skenario `pengguna lain (IDOR)` gagal (`expected 204 to be 404` & `expected 'Kos dihapus.' to be 'Kos tidak ditemukan.'`), lalu memulihkannya dan menjalankan ulang `npx vitest run`.
  3. Menjalankan pemeriksaan statis `npx tsc --noEmit` dan `npm run lint` hingga bersih tanpa galat.
  4. Menguji langsung server lokal untuk Checkpoint 1–4: `GET /api/auth/get-session` (`null`), pendaftaran akun dengan cookie `HttpOnly`, `prisma/jadikan-admin.ts`, uji injeksi `role=ADMIN` (tersimpan `PENGGUNA`), uji cookie palsu pada `/dasbor`, dan `GET /api/v1/pengguna` (`401`, `403`, `200`).
  5. Memeriksa `git status` dan `git diff --cached` untuk memastikan tidak ada `.env`, `.env.local`, `.env.test`, nilai cookie sesi, maupun secret yang ikut ter-commit.

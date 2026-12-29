# Dokumen Teknis Modul 12 — Pengujian Otomatis (Vitest dan Playwright)

Nama/NIM   : Muhammad Rafly / 105224040  
Repositori : https://github.com/rafly1764/Tubes_Kostibu_105224040  
Branch     : `praktikum/modul-12`

---

## 1. Strategi Pengujian

Produk **Kosibu** menerapkan strategi pengujian berlapis berdasarkan piramida pengujian (banyak *unit test* cepat tanpa I/O, sejumlah *integration test* ke PostgreSQL uji, dan *end-to-end test* terbatas pada alur kritis serta gerbang keamanan di peramban nyata). Khusus arsitektur Next.js App Router, *async Server Component* dan navigasi antar-halaman dengan *cookie* sesi `httpOnly` tidak diuji dengan `jsdom`, melainkan diverifikasi pada lapisan *integration* (DAL/Route Handler) dan *end-to-end* (Playwright).

### a. Pemetaan Fitur Inti terhadap Lapisan Pengujian

| Fitur Inti | Unit Test (Vitest — project `unit`) | Integration Test (Vitest — project `integrasi`) | End-to-End Test (Playwright) | Skenario Negatif Utama |
| :--- | :--- | :--- | :--- | :--- |
| **1. Tambah Data Kos** (`/tambah`, `buatKos`, `POST /api/v1/kos`) | Validasi `skemaKosDasar` / `skemaKosBaru` (`lib/skema.test.ts`: batas 3/80/500 karakter, enum `TipeKos`, `z.strictObject` penolak *mass assignment* `pemilikId`) & logika Server Action `buatKos` dengan *mock* DAL (`app/dasbor/actions.test.ts`). | `POST /api/v1/kos` ke `produk_uji` (`tests/api/kos.test.ts`): penyimpanan ke PostgreSQL, header `Location`, pemanggilan `revalidateTag("kos", "max")`. | `e2e/kos.spec.ts`: login `pengguna1`, isi formulir `/tambah`, klik `Simpan Kos`, pastikan pesan `"Kos tersimpan."` dan judul `"Kos E2E Modul 12"` muncul di `/kos`. | Masukan tidak sah (`422` Problem Details), JSON rusak (`400`), *field* asing `pemilikId` diabaikan/ditolak, akses `/tambah` tanpa login dialihkan ke `/masuk`, `POST /api/v1/kos` tanpa sesi ditolak `401`. |
| **2. Kelola & Hapus Kos Milik Sendiri** (`/dasbor`, `hapusKos`, `GET/PATCH/DELETE /api/v1/kos/[id]`) | Aturan `boleh()` & `cakupanKos()` pada `lib/otorisasi.test.ts` (11 kasus matriks RBAC + cakupan `PENGGUNA` vs `ADMIN`) & `hapusKos` di `app/dasbor/actions.test.ts`. | DAL `daftarKosMilik`, `ambilKosMilik`, `hapusKosMilik` pada `tests/integrasi/dal-kos.test.ts` + Route Handler `tests/api/kos-id.test.ts` & IDOR `tests/keamanan/idor.test.ts`. | `e2e/akses.spec.ts`: `pengguna1` mengirim `PATCH` & `DELETE /api/v1/kos/9002` (milik `pengguna2`). | Akses lintas pemilik (IDOR) mengembalikan `null`/`false` di DAL dan `404` tanpa membocorkan nama kos (`"Kos Cendana Uji 2"`); data di PostgreSQL tidak berubah. |
| **3. Katalog Publik, Pencarian & Layanan Cuaca** (`/kos`, `GET /api/v1/kos`, `GET /api/v1/cuaca`) | Validasi parameter kueri paginasi (`skemaKueriKos`) dan ID (`skemaId`) di `lib/skema.test.ts`. | `tests/api/kos.test.ts` (paginasi & filter), `tests/eksternal/cuaca.test.ts` (4 skenario *stub* `fetch`), `tests/api/cuaca.test.ts` (`200 no-store` & `503` Problem Details). | `e2e/kos.spec.ts`: verifikasi pembaruan instan `/kos` (`updateTag("kos")`) setelah penambahan melalui `/tambah`. | Query `limit`/`page` di luar batas (`400`), layanan cuaca `503`/timeout/skema berubah (*fallback* `null` → `503` Problem Details), proteksi SQLi/XSS pada kueri & teks (`tests/keamanan/sqli-xss.test.ts`). |
| **4. Manajemen Pengguna Khusus Admin** (`GET /api/v1/pengguna`) | Matriks `boleh("ADMIN", "pengguna:kelola") === true` dan `boleh("PENGGUNA", "pengguna:kelola") === false` (`lib/otorisasi.test.ts`). | Penegakan autentikasi & otorisasi lintas peran pada `tests/api/pengguna.test.ts` dan `tests/aksi/hapus-kos.test.ts`. | `e2e/akses.spec.ts`: kontrol negatif `pengguna1` → `403` tanpa bocor `@uji.local`; kontrol positif `admin` → `200` memuat `pengguna1@uji.local`. | Tanpa sesi (`401`), peran `PENGGUNA` mencoba membaca daftar akun (`403` + memastikan respons tidak membocorkan alamat surel pengguna lain). |

### b. Alasan Pemilihan Lapisan Uji

1. **Unit test (`lib/`, `app/dasbor/actions.ts`):** Dipilih untuk skema Zod (`lib/skema.ts`), matriks izin (`lib/otorisasi.ts`), dan alur keputusan Server Action (`app/dasbor/actions.ts`) karena bersifat deterministik, berjalan dalam hitungan milidetik tanpa koneksi PostgreSQL, dan mudah menguji seluruh nilai batas (*boundary values*).
2. **Integration test (`tests/`):** Dipilih untuk menguji lapisan akses data (`lib/layanan/kos.ts`), Route Handler REST API (`/api/v1/*`), layanan kriptografi, dan kontrol keamanan (IDOR, *rate limit*, SQLi/XSS) secara langsung terhadap PostgreSQL 18 uji (`produk_uji`). Dengan begitu, klausa `WHERE { id, pemilikId }` Prisma dan transaksi *database* sungguhan benar-benar diverifikasi.
3. **End-to-End test (`e2e/`):** Dipilih khusus untuk alur lintas batas klien–server–peramban nyata pada *production build* (`next build && next start -p 3100`): *middleware* `proxy.ts` (redirect `/tambah` → `/masuk`), *cookie* sesi `httpOnly` Better Auth, formulir Server Action, pembaruan *cache* `updateTag("kos")`, serta penegakan `401`/`403`/`404` melalui *request* terautentikasi.

---

## 2. Konfigurasi dan Data Uji

### a. Konfigurasi Vitest Dua Project (`vitest.config.mts`)

Vitest 5.1.2 dikonfigurasi dalam [`vitest.config.mts`](../../vitest.config.mts) dengan dua *project* terpisah agar *unit test* dapat dijalankan secara instan tanpa menyentuh PostgreSQL, sementara *integration test* memuat `.env.test` dan menjalankan penjaga *database*:

```ts
export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths(), react()],
  test: {
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["lib/**/*.ts", "app/dasbor/actions.ts"],
      exclude: ["lib/prisma.ts", "lib/auth.ts", "lib/data.ts", "lib/crypto.ts", "**/*.test.ts"],
      reporter: ["text", "html"],
      thresholds: { lines: 70, branches: 60 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["{lib,app,components}/**/*.test.{ts,tsx}"],
        },
      },
      {
        extends: true,
        test: {
          name: "integrasi",
          include: ["tests/**/*.test.ts"],
          env: loadEnv(mode, process.cwd(), ""), // mode "test" -> .env.test
          setupFiles: ["./tests/setup-integrasi.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
}));
```

- **`fileParallelism: false`** pada project `integrasi` wajib diaktifkan karena seluruh berkas uji integrasi berbagi satu basis data `produk_uji` dan melakukan pembersihan tabel (`bersihkanDb()`) sebelum setiap kasus uji. Eksekusi paralel antar-berkas akan menimbulkan *race condition* antar-transaksi.
- **`unstubGlobals: true`** menjamin *stub* global seperti `vi.stubGlobal("fetch", ...)` pada uji layanan cuaca otomatis dibersihkan setiap selesai satu kasus uji.

### b. Basis Data Uji Terpisah dan Penjaga (`tests/setup-integrasi.ts`)

Seluruh pengujian otomatis menggunakan basis data PostgreSQL 18 terpisah bernama **`produk_uji`**, bukan basis data pengembangan `produk`. Konfigurasi lokal disimpan pada `.env.test` (diabaikan oleh [`.gitignore`](../../.gitignore)), sedangkan templat tanpa rahasia dicatat pada [`.env.test.example`](../../.env.test.example).

Untuk mencegah penghapusan data pengembangan secara tidak sengaja akibat kesalahan konfigurasi `.env.test`, [`tests/setup-integrasi.ts`](../../tests/setup-integrasi.ts) memasang penjaga wajib sebelum uji integrasi dijalankan:

```ts
vi.mock("server-only", () => ({}));

const url = process.env.DATABASE_URL ?? "";
if (!url.includes("_uji")) {
  throw new Error("DATABASE_URL bukan basis data uji. Periksa .env.test.");
}
```

Jika `DATABASE_URL` mengarah ke `produk` (pengembangan) atau kosong, seluruh eksekusi *integration test* langsung gagal (*fail-closed*) sebelum satu baris pun dihapus.

### c. Fixture Sintetis dan Seed Uji (`tests/fixture.ts` & `prisma/seed-uji.ts`)

[`tests/fixture.ts`](../../tests/fixture.ts) menyediakan fungsi `bersihkanDb()`, `buatAkunUji(nama, role)`, dan `buatKosUji(...)` yang membangkitkan akun melalui `auth.api.signUpEmail` memakai domain cadangan `@uji.local` serta kata sandi dari variabel lingkungan `SANDI_UJI`.

[`prisma/seed-uji.ts`](../../prisma/seed-uji.ts) dijalankan melalui `npm run db:uji` (`prisma migrate reset --force` pada `.env.test` dilanjutkan `tsx --conditions=react-server prisma/seed-uji.ts`) untuk menyiapkan keadaan awal deterministik sebelum Playwright E2E:

| Jenis Data | Identitas / ID Tetap | Peran / Kepemilikan | Keterangan |
| :--- | :--- | :--- | :--- |
| Akun Sintetis | `pengguna1@uji.local` | `PENGGUNA` | Pemilik Kos ID `9001`; digunakan untuk uji tambah kos & uji negatif `403`/`404` |
| Akun Sintetis | `pengguna2@uji.local` | `PENGGUNA` | Pemilik Kos ID `9002` & `9003`; objek target uji IDOR dari `pengguna1` |
| Akun Sintetis | `admin@uji.local` | `ADMIN` | Kontrol positif akses `GET /api/v1/pengguna` (`200`) |
| Kos Sintetis | `id: 9001` — `Kos Melati Uji 1` (`Putri`, aktif) | Milik `pengguna1` | Data katalog publik milik `pengguna1` |
| Kos Sintetis | `id: 9002` — `Kos Cendana Uji 2` (`Putra`, aktif) | Milik `pengguna2` | Target uji IDOR `PATCH`/`DELETE /api/v1/kos/9002` |
| Kos Sintetis | `id: 9003` — `Kos Rahasia Nonaktif Uji` (`Campuran`, nonaktif) | Milik `pengguna2` | Data privat/nonaktif untuk uji kerahasiaan lintas pemilik |

### d. Konfigurasi Playwright (`playwright.config.ts`) & Kebersihan `.gitignore`

- [`playwright.config.ts`](../../playwright.config.ts) memuat `.env.test`, menjalankan *production build* pada port khusus `3100` (`webServer.command: "npm run build && npx next start -p 3100"`) agar tidak bentrok dengan server `next dev` (`3000`), serta menetapkan `fullyParallel: false` dan `workers: 1`.
- Project `setup` ([`e2e/auth.setup.ts`](../../e2e/auth.setup.ts)) melakukan login nyata melalui `/masuk` untuk `pengguna1`, `pengguna2`, dan `admin` lalu menyimpan *cookie* sesi ke `playwright/.auth/*.json` (*storageState*) agar project `chromium` dapat langsung menguji setiap peran tanpa login berulang.
- [`.gitignore`](../../.gitignore) secara eksplisit mengecualikan `.env*` (kecuali `!.env.example` dan `!.env.test.example`), `playwright/.auth/`, `playwright-report/`, `test-results/`, `.vitest/`, dan `coverage/` sehingga tidak ada *cookie* sesi maupun kredensial uji yang masuk ke Git.

---

## 3. Hasil Vitest

### a. Keluaran `npm run test:unit` dan `npm run test:integrasi`

Seluruh 14 berkas uji Vitest (91 kasus uji) lulus **100%**:

```text
> npm run test:unit

 ✓ |unit| lib/otorisasi.test.ts (11 tests) 7ms
 ✓ |unit| lib/skema.test.ts (13 tests) 14ms
 ✓ |unit| app/dasbor/actions.test.ts (7 tests) 19ms

 Test Files  3 passed (3)
      Tests  31 passed (31)
```

```text
> npm run test:integrasi

 ✓ |integrasi| tests/eksternal/cuaca.test.ts (4 tests) 7ms
 ✓ |integrasi| tests/api/cuaca.test.ts (2 tests) 5ms
 ✓ |integrasi| tests/aksi/hapus-kos.test.ts (3 tests) 6ms
 ✓ |integrasi| tests/keamanan/rate-limit.test.ts (2 tests) 5ms
 ✓ |integrasi| tests/kripto/tanda-tangan.test.ts (7 tests) 38ms
 ✓ |integrasi| tests/kripto/manajemen-kunci.test.ts (6 tests) 70ms
 ✓ |integrasi| tests/integrasi/dal-kos.test.ts (4 tests) 759ms
 ✓ |integrasi| tests/api/kos.test.ts (9 tests) 838ms
 ✓ |integrasi| tests/api/kos-id.test.ts (9 tests) 1117ms
 ✓ |integrasi| tests/keamanan/sqli-xss.test.ts (5 tests) 1317ms
 ✓ |integrasi| tests/keamanan/idor.test.ts (9 tests) 1719ms

 Test Files  11 passed (11)
      Tests  60 passed (60)
```

Ringkasan berkas uji baru pada Modul 12:
- [`lib/skema.test.ts`](../../lib/skema.test.ts) (13 uji): validasi sah, nilai batas 3/80/500 karakter, penolakan 2/81/501 karakter & spasi saja, enum `TipeKos` tidak valid, penolakan *mass assignment* `pemilikId`, `skemaKosBaru`, `skemaKosUbah`, `skemaKueriKos`, dan `skemaId`.
- [`lib/otorisasi.test.ts`](../../lib/otorisasi.test.ts) (11 uji): 9 kombinasi matriks `boleh(peran, izin)` + 2 uji `cakupanKos` (`PENGGUNA` menghasilkan `{ pemilikId }`, `ADMIN` menghasilkan `{}`).
- [`app/dasbor/actions.test.ts`](../../app/dasbor/actions.test.ts) (7 uji): `buatKos` & `hapusKos` memakai `vi.mock("@/lib/dal")`, `vi.mock("@/lib/layanan/kos")`, dan `vi.mock("next/cache")` — memastikan `pemilikId` dari `FormData` diabaikan dan `updateTag("kos")` dipanggil hanya pada cabang sukses.
- [`tests/integrasi/dal-kos.test.ts`](../../tests/integrasi/dal-kos.test.ts) (4 uji): `daftarKosMilik`, `ambilKosMilik` lintas pemilik → `null`, `hapusKosMilik` lintas pemilik → `false` & data tetap utuh di PostgreSQL, serta akses `ADMIN`.

### b. Bukti Uji Berubah Merah Saat Kontrol Dirusak (Verifikasi Mutasi Negatif)

Untuk memastikan pengujian tidak memberikan *false confidence*, dilakukan dua eksperimen perusakan kontrol sementara (keduanya dikembalikan segera setelah hasil merah tercatat):

**1. Perusakan Kontrol Unit (`app/dasbor/actions.ts` — `buatKos`):**
`pemilikId` pada argumen `buatKosUntukPemilik` diubah sementara untuk membaca `fd.get("pemilikId")` alih-alih `pengguna.id` dari sesi. Menjalankan `npm run test:unit` langsung menghasilkan kegagalan tepat pada asersi anti-*mass-assignment*:

```text
 FAIL |unit| app/dasbor/actions.test.ts > buatKos > menyimpan kos dengan pemilikId dari sesi dan mengabaikan pemilikId dari formulir
AssertionError: expected "vi.fn()" to be called with arguments: [ { id: 'u-1', role: 'PENGGUNA' }, …(1) ]

Received:
  1st vi.fn() call:
    [
      {
-       "id": "u-1",
+       "id": "u-2",
        "role": "PENGGUNA",
      }, ...
    ]

 Test Files  1 failed | 2 passed (3)
      Tests  1 failed | 30 passed (31)
```

**2. Perusakan Kontrol Integrasi (`lib/layanan/kos.ts` — `ambilKosMilik`):**
Penyaring kepemilikan `...cakupanKos(p)` pada klausa `where` dihapus sementara sehingga `prisma.kos.findFirst({ where: { id } })` tidak membatasi pemilik. Menjalankan `npx vitest run tests/integrasi/dal-kos.test.ts` langsung berubah merah dan menangkap kebocoran objek milik pengguna lain:

```text
 FAIL |integrasi| tests/integrasi/dal-kos.test.ts > DAL Kos (produk_uji) > ambilKosMilik untuk kos milik pengguna lain menghasilkan null
AssertionError: expected { id: 9066, nama: 'Kos Rahasia B', …(9) } to be null
 ❯ tests/integrasi/dal-kos.test.ts:44:22
     43|     const hasil = await ambilKosMilik(pA, kosB.id);
     44|     expect(hasil).toBeNull();
       |                      ^

 Test Files  1 failed (1)
      Tests  1 failed | 3 passed (4)
```

Setelah kedua kontrol dikembalikan ke implementasi asli, seluruh **91/91 uji Vitest** kembali lulus hijau.

---

## 4. Hasil Playwright

### a. Keluaran Eksekusi `CI=1 npm run uji:semua` (Tahap E2E)

Seluruh **9 skenario Playwright** (`3 setup` + `6 chromium`) lulus **100%** dalam **21,7 detik** pada *production build* di `http://localhost:3100`:

```text
Running 9 tests using 1 worker

  ✓  1 [setup] › e2e\auth.setup.ts:6:7 › masuk sebagai pengguna1 (1.2s)
  ✓  2 [setup] › e2e\auth.setup.ts:6:7 › masuk sebagai pengguna2 (508ms)
  ✓  3 [setup] › e2e\auth.setup.ts:6:7 › masuk sebagai admin (474ms)
  ✓  4 [chromium] › e2e\akses.spec.ts:6:7 › tanpa login › halaman tambah kos dialihkan ke /masuk (300ms)
  ✓  5 [chromium] › e2e\akses.spec.ts:11:7 › tanpa login › POST /api/v1/kos ditolak 401 (220ms)
  ✓  6 [chromium] › e2e\akses.spec.ts:27:7 › sebagai pengguna1 › peran salah: daftar pengguna ditolak 403 tanpa bocor email (179ms)
  ✓  7 [chromium] › e2e\akses.spec.ts:35:7 › sebagai pengguna1 › objek milik pengguna2 (IDOR): PATCH dan DELETE menghasilkan 404 tanpa data (138ms)
  ✓  8 [chromium] › e2e\akses.spec.ts:53:7 › sebagai admin (kontrol positif) › daftar pengguna dapat dibaca (200) (90ms)
  ✓  9 [chromium] › e2e\kos.spec.ts:5:5 › pengguna menambah kos melalui formulir dan melihatnya di katalog (573ms)

  9 passed (21.7s)
```

### b. Tangkapan Layar Laporan HTML Playwright

![Laporan HTML Playwright — 9/9 Lulus](modul12-playwright-report.png)

### c. Tabel Skenario Akses Tidak Sah & Keputusan Kode Status (`401` / `403` / `404`)

| No | Skenario & Permintaan | Akun / Sesi | Status Diharapkan | Status Aktual | Asersi Tambahan & Hasil |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 1 | Akses halaman privat `GET /tambah` | Tanpa login (`storageState` kosong) | Redirect `/masuk` | Redirect `/masuk` | `toHaveURL(/\/masuk/)` — **Lulus** |
| 2 | Mutasi API `POST /api/v1/kos` tanpa sesi | Tanpa login (`storageState` kosong) | `401` | `401` | `content-type` berisi `application/problem+json` — **Lulus** |
| 3 | Akses endpoint admin `GET /api/v1/pengguna` dengan peran salah | `pengguna1` (`PENGGUNA`) | `403` | `403` | Isi respons tidak memuat `"@uji.local"` — **Lulus** |
| 4 | Akses IDOR `PATCH /api/v1/kos/9002` milik `pengguna2` | `pengguna1` (`PENGGUNA`) | `404` | `404` | Isi respons tidak memuat `"Kos Cendana Uji 2"` — **Lulus** |
| 5 | Akses IDOR `DELETE /api/v1/kos/9002` milik `pengguna2` | `pengguna1` (`PENGGUNA`) | `404` | `404` | Isi respons tidak memuat `"Kos Cendana Uji 2"` — **Lulus** |
| 6 | Kontrol positif `GET /api/v1/pengguna` oleh admin | `admin` (`ADMIN`) | `200` | `200` | Isi respons memuat `"pengguna1@uji.local"` — **Lulus** |

**Alasan Pilihan Kode Status (merujuk RFC 9110):**
- **`401 Unauthorized`** digunakan saat permintaan ke API belum memiliki identitas/sesi sah (belum terautentikasi), sehingga klien mengetahui perlu melakukan autentikasi ulang.
- **`403 Forbidden`** digunakan saat identitas pengguna sudah sah (`pengguna1`), tetapi perannya (`PENGGUNA`) tidak memiliki izin *role-level* untuk *endpoint* khusus admin (`GET /api/v1/pengguna`); fakta bahwa *endpoint* admin ada tidak bersifat rahasia.
- **`404 Not Found`** (bukan `403`) digunakan pada akses *object-level* milik pengguna lain (`PATCH`/`DELETE /api/v1/kos/9002`) sesuai RFC 9110 §15.5.4 untuk mencegah *object existence enumeration* — penyerang tidak bisa membedakan apakah ID `9002` milik orang lain atau memang tidak ada di *database*.

---

## 5. Cakupan Kode dan Audit Dependensi

### a. Laporan Cakupan Kode (`npm run test:cakupan`)

Menjalankan `npm run test:cakupan` (`vitest run --coverage` dengan `@vitest/coverage-v8`) melampaui ambang batas yang ditetapkan di `vitest.config.mts` (`lines: 70`, `branches: 60`):

```text
 % Coverage report from v8
--------------------------|---------|----------|---------|---------|-------------------
File                      | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
--------------------------|---------|----------|---------|---------|-------------------
All files                 |   84.09 |    66.66 |   90.56 |   85.19 |
 app/dasbor               |   79.41 |       55 |     100 |   79.31 |
  actions.ts              |   79.41 |       55 |     100 |   79.31 | 32-38,70-76
 lib                      |   65.34 |    60.65 |      80 |   66.66 |
  dal.ts                  |       0 |        0 |       0 |       0 | 22-85
  deteksi-insiden.ts      |   98.21 |    81.57 |     100 |     100 | 76-94,105,127,139
  log-keamanan.ts         |   66.66 |       50 |     100 |   66.66 | 44-47
  otorisasi.ts            |     100 |      100 |     100 |     100 |
  rate-limit.ts           |   92.30 |       75 |     100 |   91.66 | 30
  skema.ts                |     100 |      100 |     100 |     100 |
 lib/api                  |     100 |      100 |     100 |     100 |
  problem.ts              |     100 |      100 |     100 |     100 |
 lib/dal                  |       0 |        0 |       0 |       0 |
  kos.ts                  |       0 |        0 |       0 |       0 | 18-33
 lib/eksternal            |     100 |     87.5 |     100 |     100 |
  cuaca.ts                |     100 |     87.5 |     100 |     100 | 16
 lib/kripto               |   85.03 |    65.11 |   96.77 |   86.09 |
  manajemen-kunci.ts      |   84.07 |    54.71 |   95.23 |   84.76 | ...
  tanda-tangan.ts         |   86.53 |     77.5 |     100 |   88.23 | ...
 lib/layanan              |      50 |       50 |      80 |      50 |
  kos.ts                  |      50 |       50 |      80 |      50 | 9-23
--------------------------|---------|----------|---------|---------|-------------------
```

- **Modul inti keamanan & validasi mencapai 100%:** `lib/skema.ts` (`100%`), `lib/otorisasi.ts` (`100%`), `lib/api/problem.ts` (`100%`), `lib/eksternal/cuaca.ts` (`100%` lines), dan `lib/deteksi-insiden.ts` (`100%` lines).
- **Analisis baris belum tercakup:**
  - `app/dasbor/actions.ts` baris 32–38 & 70–76 adalah blok `catch` untuk galat tak terduga koneksi Prisma saat runtime.
  - `lib/layanan/kos.ts` baris 9–23 adalah fungsi `"use cache"` `daftarKosPublik()` yang bergantung pada runtime Next.js Cache Components sehingga diverifikasi lewat Playwright E2E (`e2e/kos.spec.ts`).
  - `lib/dal.ts` memakai `headers()` dan `redirect()` Next.js yang bekerja di dalam *request lifecycle* Next.js; fungsinya diverifikasi secara menyeluruh melalui `e2e/akses.spec.ts` dan `e2e/kos.spec.ts`.
  - `lib/log-keamanan.ts` baris 44–47 sengaja dilewati saat `process.env.VITEST` aktif agar pengujian otomatis tidak mengotori berkas log JSONL lokal.

### b. Audit Dependensi (`npm audit`) dan Tindak Lanjut

Keluaran perintah `npm audit --omit=dev --audit-level=high` disimpan lengkap pada [`docs/bukti/audit-modul-12.txt`](../bukti/audit-modul-12.txt):

```text
# npm audit report (npm audit --omit=dev --audit-level=high)

effect  <=3.22.0
Severity: high
Effect: ReDoS in Schema.TemplateLiteral compiled regex - https://github.com/advisories/GHSA-7589-6fvf-x4pw
fix available via `npm audit fix --force`
Will install prisma@8.0.1, which is a breaking change
node_modules/effect
  @prisma/config  >=6.13.0-dev.1
    prisma  6.13.0-dev.1 - 7.11.0-dev.18 || >=8.1.0-dev.1

mysql2  <=3.24.6
Severity: high
mysql2: SQL injection under the server's NO_BACKSLASH_ESCAPES SQL mode - https://github.com/advisories/GHSA-f763-mv98-7rv9
fix available via `npm audit fix --force`
Will install prisma@8.0.1, which is a breaking change

4 high severity vulnerabilities
```

**Evaluasi & Keputusan Tindak Lanjut:**
1. **Tidak menjalankan `npm audit fix --force` secara membabi buta:** Kedua temuan (`effect` dan `mysql2`) merupakan dependensi transitif milik CLI `prisma@7.10.1` (`devDependencies` yang ikut terbaca dalam pohon paket); perbaikan otomatis memerlukan *breaking major upgrade* ke `prisma@8.0.1` yang keluar dari standar stack acuan praktikum (Prisma 7).
2. **Analisis keterjangkauan (*reachability*):**
   - `mysql2` **tidak pernah dieksekusi di runtime produksi** karena Kosibu menggunakan PostgreSQL 18 melalui `@prisma/adapter-pg` dan `pg` (bukan MySQL).
   - `effect` hanya dipakai secara internal oleh `@prisma/config` saat menjalankan CLI Prisma pada waktu bangun/migrasi (*build-time*), tidak menerima masukan pengguna akhir di runtime Next.js.
3. **Mitigasi berkelanjutan:** Pemantauan dependensi otomatis diaktifkan melalui [`.github/dependabot.yml`](../../.github/dependabot.yml) dengan jadwal `weekly` (`open-pull-requests-limit: 5`) agar pembaruan minor/patch aman di bawah Prisma 7 segera terdeteksi melalui Pull Request.

---

## 6. Kendala dan Penyelesaian

Pengujian otomatis pada Modul 12 berhasil mengungkap **dua bug nyata pada kode produk** dan **dua kendala perkakas** yang seluruhnya telah diperbaiki:

1. **Bug Nyata #1 — Halaman `/tambah` tidak otomatis mengarahkan tamu ke `/masuk`:**
   - *Kendala:* Saat menjalankan `e2e/akses.spec.ts` pertama kali, skenario `"halaman tambah kos dialihkan ke /masuk"` gagal karena `proxy.ts` hanya mencantumkan `/dasbor/:path*` dan `/keluar` pada `config.matcher`, sehingga `GET /tambah` tetap merender formulir klien tanpa redirect.
   - *Penyelesaian:* Menambahkan `"/tambah/:path*"` ke `config.matcher` pada [`proxy.ts`](../../proxy.ts). Uji E2E langsung lulus.
2. **Bug Nyata #2 — Katalog `/kos` menampilkan data basi setelah menambah kos lewat `/tambah`:**
   - *Kendala:* Skenario `e2e/kos.spec.ts` gagal menemukan heading `"Kos E2E Modul 12"` saat langsung menavigasi ke `/kos` setelah klik `Simpan Kos`. Penyebabnya, Server Action `buatKos` di [`app/dasbor/actions.ts`](../../app/dasbor/actions.ts) masih memakai `revalidateTag("kos", "max")` (stale-while-revalidate) sehingga kunjungan pertama tetap menyajikan salinan *cache* lama.
   - *Penyelesaian:* Mengganti `revalidateTag("kos", "max")` menjadi **`updateTag("kos")`** di [`app/dasbor/actions.ts`](../../app/dasbor/actions.ts) agar Server Action menerapkan *read-your-own-writes* seketika.
3. **Kendala Perkakas #1 — `tsx prisma/seed-uji.ts` gagal oleh `import "server-only"`:**
   - *Kendala:* `prisma/seed-uji.ts` mengimpor `lib/prisma.ts` yang memiliki penjaga `import "server-only"`; Node/tsx standar menolak impor tersebut di luar bundel React Server.
   - *Penyelesaian:* Menambahkan bendera `--conditions=react-server` pada skrip `"db:uji"` di [`package.json`](../../package.json) (`tsx --conditions=react-server prisma/seed-uji.ts`).
4. **Kendala Perkakas #2 — ESLint memindai berkas hasil *build* laporan `coverage/` dan `playwright-report/`:**
   - *Kendala:* Ketika `npm run uji:semua` dijalankan ulang setelah laporan cakupan dan Playwright terbuat, `npm run lint` memindai berkas JS terkompilasi di dalam `coverage/` dan `playwright-report/`.
   - *Penyelesaian:* Menambahkan `coverage/**`, `playwright-report/**`, `test-results/**`, `playwright/**`, dan `.lab/**` ke `globalIgnores` pada [`eslint.config.mjs`](../../eslint.config.mjs).

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan:** Antigravity (model Gemini).
- **Perintah utama:**
  1. Meminta penyusunan dan penerapan seluruh tahapan Praktikum Modul 12 (konfigurasi Vitest dua project, pemisahan basis data `produk_uji`, unit test Zod/otorisasi/Server Action, integration test DAL, seed sintetis, Playwright E2E + skenario akses tidak sah, laporan cakupan v8, audit dependensi, serta penyusunan `docs/praktikum/modul-12.md` sesuai rubrik penilaian).
- **Bagian yang digunakan dan dimodifikasi:**
  - Konfigurasi [`vitest.config.mts`](../../vitest.config.mts), [`playwright.config.ts`](../../playwright.config.ts), [`package.json`](../../package.json), [`.env.test.example`](../../.env.test.example), [`.github/dependabot.yml`](../../.github/dependabot.yml), dan [`eslint.config.mjs`](../../eslint.config.mjs).
  - Penguatan validasi `z.strictObject` di [`lib/skema.ts`](../../lib/skema.ts), penambahan `ambilKosMilik` di [`lib/layanan/kos.ts`](../../lib/layanan/kos.ts), perbaikan `updateTag("kos")` di [`app/dasbor/actions.ts`](../../app/dasbor/actions.ts), dan perbaikan matcher `"/tambah/:path*"` di [`proxy.ts`](../../proxy.ts).
  - Penulisan berkas uji [`lib/skema.test.ts`](../../lib/skema.test.ts), [`lib/otorisasi.test.ts`](../../lib/otorisasi.test.ts), [`app/dasbor/actions.test.ts`](../../app/dasbor/actions.test.ts), [`tests/setup-integrasi.ts`](../../tests/setup-integrasi.ts), [`tests/fixture.ts`](../../tests/fixture.ts), [`tests/integrasi/dal-kos.test.ts`](../../tests/integrasi/dal-kos.test.ts), [`prisma/seed-uji.ts`](../../prisma/seed-uji.ts), [`e2e/auth.setup.ts`](../../e2e/auth.setup.ts), [`e2e/kos.spec.ts`](../../e2e/kos.spec.ts), dan [`e2e/akses.spec.ts`](../../e2e/akses.spec.ts).
- **Cara memverifikasi secara independen:**
  1. Menjalankan seluruh rangkaian verifikasi dalam satu perintah `CI=1 npm run uji:semua` dan memastikan seluruh tahap (`npm run lint`, `tsc --noEmit`, `npm run db:uji`, `npm run test:cakupan` 14/14 berkas 91/91 uji dengan cakupan lines 85,19% & branches 66,66%, serta `npm run e2e` 9/9 uji pada port `3100`) keluar dengan kode `0`.
  2. Melakukan uji mutasi negatif dua kali secara manual (merusak `pemilikId` pada `buatKos` dan menghapus `...cakupanKos(p)` pada `ambilKosMilik`) untuk memverifikasi langsung bahwa pengujian berubah merah pada asersi yang tepat, lalu memeriksa `git diff` agar tidak ada sisa perubahan uji sementara.
  3. Memeriksa tangkapan layar [`modul12-playwright-report.png`](modul12-playwright-report.png), hasil [`docs/bukti/audit-modul-12.txt`](../bukti/audit-modul-12.txt), serta `git status` agar `.env.test` dan `playwright/.auth/` tetap terabaikan oleh Git.

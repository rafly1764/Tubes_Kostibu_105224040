# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

Nama/NIM   : Muhammad Rafly / 105224040  
Repositori : https://github.com/rafly1764/Tubes_Kostibu_105224040

---

## 1. Layanan Eksternal

### a. Identitas Layanan, Data yang Diambil, dan Ketentuan Pemakaian
- **Nama Layanan:** Open-Meteo Weather Forecast API (`v1`).
- **URL Dokumentasi:** https://open-meteo.com/en/docs
- **Data yang Diambil:** Suhu udara terkini pada ketinggian 2 meter (`current.temperature_2m`, dipetakan menjadi `suhuC` dalam satuan `°C`) beserta waktu pencatatan pengamatan (`current.time`, dipetakan menjadi `waktu` dalam zona waktu `Asia/Jakarta`) untuk koordinat sekitar kampus Universitas Pertamina (`latitude=-6.23`, `longitude=106.78`). Pada produk **Kosibu**, informasi suhu sekitar kampus membantu calon penyewa memperkirakan kenyamanan hunian (misalnya kebutuhan kamar ber-AC vs kipas angin).
- **Ketentuan Pemakaian:** Gratis untuk penggunaan nonkomersial dan pendidikan tanpa memerlukan kunci API (*no API key required*), dengan batas pemakaian wajar (*fair use*: hingga 10.000 permintaan/hari, 5.000/jam, dan 600/menit) serta mencantumkan atribusi sumber **Open-Meteo** pada antarmuka.

### b. Konfigurasi *Environment Variable* dan Isi `.env.example`
Seluruh konfigurasi layanan disimpan pada variabel lingkungan server tanpa awalan `NEXT_PUBLIC_` agar alamat layanan maupun kunci rahasia tidak pernah masuk ke bundel JavaScript peramban:
- `DATABASE_URL` — URL koneksi PostgreSQL (`produk` pada `.env`, dan `produk_test` pada `.env.test`).
- `CUACA_API_URL` — Endpoint dasar layanan cuaca (`https://api.open-meteo.com/v1/forecast` pada `.env.local`, dan `https://api.open-meteo.invalid/v1/forecast` pada `.env.test` agar pengujian yang lupa meniru jaringan langsung gagal secara deterministik).
- `CUACA_API_KEY` — Variabel cadangan apabila aplikasi kelak berpindah ke penyedia cuaca berbayar yang mewajibkan kunci API.

Isi berkas [`.env.example`](../../.env.example) yang di-*commit* ke repositori (tanpa nilai rahasia):
```dotenv
DATABASE_URL=
CUACA_API_URL=
CUACA_API_KEY=
```

### c. Batas Waktu, Validasi Respons, dan Mekanisme *Fallback*
Pemanggilan layanan eksternal dienkapsulasi di [`lib/eksternal/cuaca.ts`](../../lib/eksternal/cuaca.ts) dengan baris pertama `import "server-only";` sehingga proses *build* akan langsung menolak apabila modul ini tidak sengaja diimpor oleh *Client Component*:
1. **Batas Waktu (*Timeout*):** `fetch(url, { signal: AbortSignal.timeout(3000) })` membatalkan permintaan secara otomatis setelah **3 detik** dengan `DOMException` bernama `TimeoutError` agar halaman dan endpoint tidak menggantung saat server pihak ketiga lambat.
2. **Pemeriksaan Status HTTP:** Karena `fetch()` tidak melempar galat pada status `4xx`/`5xx`, kode memeriksa `if (!res.ok)`, mencatat `console.error("cuaca: status", res.status)`, lalu mengembalikan `null`.
3. **Validasi Skema Zod:** Payload JSON divalidasi dengan `SkemaCuaca.safeParse(...)` (`{ current: { time: z.string(), temperature_2m: z.number() } }`). Bila penyedia mengubah bentuk respons JSON, fungsi mencatat `console.error("cuaca: format respons berubah")` dan mengembalikan `null` tanpa meneruskan data mentah yang tidak tervalidasi.
4. **Penanganan Galat Jaringan & *Fallback*:** Blok `catch` menangkap `TimeoutError` maupun kegagalan jaringan/DNS (`TypeError`), mencatat `console.error("cuaca: gagal", (e as Error).name)`, dan selalu mengembalikan `null` (fungsi tidak pernah melempar galat).
   - Pada [`app/api/v1/cuaca/route.ts`](../../app/api/v1/cuaca/route.ts), nilai `null` diterjemahkan menjadi respons **`503 Service Unavailable`** berformat **Problem Details (RFC 9457)** melalui helper `problem()`, sedangkan data valid dikembalikan sebagai **`200 OK`** dengan header `Cache-Control: no-store`.
   - Pada [`components/KartuCuaca.tsx`](../../components/KartuCuaca.tsx), nilai `null` dirender sebagai kondisi sebagian (`<p role="status">`) tanpa merusak tampilan daftar katalog kos.

### d. Keluaran `curl -i GET /api/v1/cuaca` (Kondisi `200` dan `503`)

**Kondisi Normal (`200 OK`):**
```http
$ curl.exe -i http://localhost:3099/api/v1/cuaca
HTTP/1.1 200 OK
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
cache-control: no-store
content-type: application/json
Date: Wed, 09 Dec 2026 15:26:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"suhuC":26.9,"waktu":"2026-12-09T22:15"}
```

**Kondisi Gagal (`CUACA_API_URL=https://api.open-meteo.invalid/v1/forecast` → `503 Service Unavailable`):**
```http
$ curl.exe -i http://localhost:3099/api/v1/cuaca
HTTP/1.1 503 Service Unavailable
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
content-type: application/problem+json
Date: Wed, 09 Dec 2026 15:26:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"about:blank","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat."}
```
Log pada terminal server saat kondisi `503`:
```text
cuaca: gagal TypeError
```

---

## 2. Strategi Cache

### a. Konfigurasi *Cache Components* pada `next.config.ts`
Isi [`next.config.ts`](../../next.config.ts):
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
```

### b. Tabel Klasifikasi Data Produk, Profil `cacheLife`, Tag, dan Pembatalan

| Data pada Produk Kosibu | Klasifikasi Data | Di-cache dengan `"use cache"`? | Profil `cacheLife` | `cacheTag` | Fungsi Pembatalan Saat Mutasi | Alasan Teknis & Keamanan |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| Daftar katalog kos publik beserta jumlah ulasan (`daftarKosPublik()` di `lib/layanan/kos.ts`) | **Data bersama** | **Ya** | `"hours"` | `"kos"` | `revalidateTag("kos", "max")` pada Route Handler `POST`, `PATCH`, dan `DELETE` | Isinya identik bagi seluruh pengunjung publik dan frekuensi baca jauh lebih tinggi daripada frekuensi ubah. |
| Detail satu kos & daftar ulasan penyewa (`/kos/[id]`) | **Data bersama** (per parameter `id`) | Tidak (saat permintaan di dalam `<Suspense>`) | — | — | `revalidatePath("/kos/[id]")` pada Server Action ulasan/ubah | Dibaca per permintaan berdasarkan `params.id` di dalam batas `<Suspense>` agar tidak memicu *blocking-route*. |
| Suhu terkini sekitar kampus (`ambilCuaca()` pada `KartuCuaca` & `GET /api/v1/cuaca`) | **Data bersama waktu-nyata** (saat permintaan) | **Tidak** | — (`Cache-Control: no-store` di API) | — | Tidak ada (selalu diambil segar di dalam `<Suspense>`) | Data cuaca cepat usang dan berisiko menyimpan nilai gagal `null` bila di-*cache* tanpa pemisahan khusus. |
| Catatan kriteria idaman pencari kos (`Panel Samping` / `Template`) & sesi login pengelola (`/login`) | **Data per pengguna** | **Tidak** | — | — | — | Memuat masukan/preferensi spesifik satu pengguna; memasukkannya ke *cache* bersama berisiko membocorkan data antar-pengunjung. |

### c. Hasil Pengamatan Waktu `"Data diambil pukul ... WIB"` Sebelum dan Sesudah `PATCH`

Perintah mutasi yang digunakan saat pengamatan pada entitas `Kos Garuda` (`id = 2`) di server pengembangan (deskripsi asli dikembalikan kembali setelah pengamatan selesai):
```bash
curl.exe -i -X PATCH http://localhost:3000/api/v1/kos/2 -H "Content-Type: application/json" -d "{\"deskripsi\":\"Akses 24 jam, parkir luas. (diperbarui via PATCH)\"}"
```

| Tahap Pengamatan | Waktu `"Data diambil pukul ... WIB"` di Halaman `/kos` | Data Katalog yang Tampil | Penjelasan Perilaku Cache |
| :--- | :---: | :--- | :--- |
| 1. Pembukaan awal `/kos` & dimuat ulang 3 kali berturut-turut (sebelum `PATCH`) | `21.35.43 WIB` | Data awal (`"Akses 24 jam, parkir luas."`) | Waktu **tetap `21.35.43 WIB`** pada ketiga *reload* karena hasil `daftarKosPublik()` disajikan langsung dari *cache* bertag `"kos"`. |
| 2. Saat permintaan `PATCH /api/v1/kos/2` berhasil (`200 OK`) | `21.35.50 WIB` *(waktu eksekusi `PATCH`)* | Respons JSON API sudah berisi deskripsi baru | Handler `PATCH` memanggil `revalidateTag("kos", "max")` yang menandai entri *cache* `"kos"` sebagai *stale* (basi). |
| 3. Muat ulang **pertama** `/kos` setelah `PATCH` | `21.35.43 WIB` | **Masih menampilkan data lama (*stale*)** | Profil `"max"` menerapkan *stale-while-revalidate*: permintaan pertama segera dilayani dengan data lama sambil server mengambil ulang data baru dari PostgreSQL di latar belakang. |
| 4. Muat ulang **kedua** `/kos` setelah `PATCH` | `21.35.54 WIB` | **Menampilkan deskripsi baru & waktu baru** | Pembaruan latar belakang telah selesai mengganti entri *cache* `"kos"`, sehingga halaman menyajikan data dan stempel waktu terbaru. |

---

## 3. Kondisi Antarmuka

### a. Kondisi Memuat (`app/kos/loading.tsx`)
Kerangka halaman (*skeleton*) dengan `aria-busy="true"` dan `animate-pulse` tampil seketika saat segmen `/kos` sedang memuat data:

![Kondisi Memuat Katalog](./modul9-kondisi-memuat.png)

### b. Kondisi Sebagian — Layanan Cuaca Gagal (`components/KartuCuaca.tsx`)
Saat `CUACA_API_URL` tidak dapat dihubungi, batas `<Suspense>` cuaca menampilkan kotak peringatan `<p role="status">` berwarna kuning (*amber*), sedangkan daftar katalog kos dari PostgreSQL tetap tampil dan berfungsi normal:

![Kondisi Sebagian Katalog](./modul9-kondisi-sebagian.png)

### c. Kondisi Galat Tak Terduga (`app/kos/error.tsx`) dan Pemulihan `retry()`
Saat halaman katalog mengalami galat tak terduga saat *rendering*, batas galat `error.tsx` menampilkan `<main role="alert">` berjudul **"Katalog gagal dimuat"** beserta tombol **"Coba lagi"** yang memanggil `retry()` untuk memulihkan segmen tanpa memuat ulang tab peramban:

![Kondisi Galat Katalog](./modul9-kondisi-galat.png)

---

## 4. Pengujian API

### a. Tabel Rencana dan Hasil Uji berdasarkan `docs/api/openapi.yaml`

Seluruh nilai harapan kode status, struktur *body*, serta *header* (`Location`, `Cache-Control`, `Content-Type: application/problem+json`) diturunkan langsung dari spesifikasi [`docs/api/openapi.yaml`](../api/openapi.yaml):

| No | Berkas Uji | Endpoint / Unit | Skenario Uji | Status / Hasil Harapan (`openapi.yaml`) | Hasil Aktual | Status |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: |
| 1 | `tests/api/kos.test.ts` | `GET /api/v1/kos` | Mengambil daftar kos halaman bawaan | `200`, `{ data (1 item), meta: { halaman: 1, batas: 10, total: 1 } }` | `200`, panjang `data` = 1, `meta` sesuai | Lulus |
| 2 | `tests/api/kos.test.ts` | `GET /api/v1/kos` | Parameter kueri `batas=500` melebihi `maximum: 50` | `400`, `application/problem+json` | `400`, `application/problem+json` | Lulus |
| 3 | `tests/api/kos.test.ts` | `POST /api/v1/kos` | Membuat kos baru valid (`KosBaru`) | `201`, header `Location: /api/v1/kos/{id}`, `revalidateTag("kos", "max")` dipanggil | `201`, `Location` cocok, `revalidateTag` terpanggil | Lulus |
| 4 | `tests/api/kos.test.ts` | `POST /api/v1/kos` | Mengirim body JSON rusak (`"{rusak"`) | `400`, `application/problem+json`, `revalidateTag` tidak dipanggil | `400`, `application/problem+json`, tidak terpanggil | Lulus |
| 5 | `tests/api/kos.test.ts` | `POST /api/v1/kos` | Field wajib `nama` kosong (`""`, `< minLength: 3`) | `422`, `application/problem+json`, `revalidateTag` tidak dipanggil | `422`, `application/problem+json`, tidak terpanggil | Lulus |
| 6 | `tests/api/kos.test.ts` | `POST /api/v1/kos` | Nilai `tipe` di luar enum `TipeKos` (`"Asrama"`) | `422`, `application/problem+json`, `revalidateTag` tidak dipanggil | `422`, `application/problem+json`, tidak terpanggil | Lulus |
| 7 | `tests/api/kos.test.ts` | `POST /api/v1/kos` | Mengirim `nama` kos duplikat (konflik unik `P2002`) | `409`, `application/problem+json`, `revalidateTag` tidak dipanggil | `409`, `application/problem+json`, tidak terpanggil | Lulus |
| 8 | `tests/api/kos-id.test.ts` | `GET /api/v1/kos/{id}` | Mengambil detail untuk `id` kos yang ada | `200`, objek `Kos` sesuai `id` | `200`, `nama` kos sesuai | Lulus |
| 9 | `tests/api/kos-id.test.ts` | `GET /api/v1/kos/{id}` | Parameter path `id` bukan bilangan bulat positif (`"abc"`) | `400`, `application/problem+json` | `400`, `application/problem+json` | Lulus |
| 10 | `tests/api/kos-id.test.ts` | `GET /api/v1/kos/{id}` | Mengambil detail untuk `id` yang tidak ada (`"999999"`) | `404`, `application/problem+json` | `404`, `application/problem+json` | Lulus |
| 11 | `tests/api/kos-id.test.ts` | `PATCH /api/v1/kos/{id}` | Mengubah sebagian field (`{ tersedia: false }`) | `200`, `tersedia: false`, `revalidateTag("kos", "max")` dipanggil | `200`, `tersedia: false`, `revalidateTag` terpanggil | Lulus |
| 12 | `tests/api/kos-id.test.ts` | `PATCH /api/v1/kos/{id}` | Mengubah `nama` menjadi kosong (`""`) | `422`, `application/problem+json`, `revalidateTag` tidak dipanggil | `422`, `application/problem+json`, tidak terpanggil | Lulus |
| 13 | `tests/api/kos-id.test.ts` | `PATCH /api/v1/kos/{id}` | Mengubah kos dengan `id` tidak ditemukan (`"999999"`) | `404`, `application/problem+json`, `revalidateTag` tidak dipanggil | `404`, `application/problem+json`, tidak terpanggil | Lulus |
| 14 | `tests/api/kos-id.test.ts` | `DELETE /api/v1/kos/{id}` | Menghapus kos tanpa ulasan, diikuti pemeriksaan `GET` | `204` (`revalidateTag("kos", "max")` dipanggil), lalu `GET` → `404` | `204`, `revalidateTag` terpanggil, `GET` → `404` | Lulus |
| 15 | `tests/api/kos-id.test.ts` | `DELETE /api/v1/kos/{id}` | Menghapus kos dengan `id` tidak ditemukan (`"999999"`) | `404`, `application/problem+json`, `revalidateTag` tidak dipanggil | `404`, `application/problem+json`, tidak terpanggil | Lulus |
| 16 | `tests/api/kos-id.test.ts` | `DELETE /api/v1/kos/{id}` | Menghapus kos yang masih memiliki `Ulasan` terkait | `409`, `application/problem+json`, `revalidateTag` tidak dipanggil | `409`, `application/problem+json`, tidak terpanggil | Lulus |
| 17 | `tests/api/kos-id.test.ts` | `GET /api/v1/kos/{id}/ulasan` | Mengambil daftar ulasan untuk `id` kos yang ada | `200`, `{ data: Ulasan[] }` (panjang 1) | `200`, panjang `data` = 1 | Lulus |
| 18 | `tests/api/kos-id.test.ts` | `GET /api/v1/kos/{id}/ulasan` | Mengambil daftar ulasan untuk `id` kos tidak ada (`"999999"`) | `404`, `application/problem+json` | `404`, `application/problem+json` | Lulus |
| 19 | `tests/eksternal/cuaca.test.ts` | `ambilCuaca()` (`fetch` tiruan) | Respons Open-Meteo valid | `{ suhuC: 31.2, waktu: "2026-10-16T15:30" }` & URL memuat `current=temperature_2m` | Nilai objek & query URL sesuai | Lulus |
| 20 | `tests/eksternal/cuaca.test.ts` | `ambilCuaca()` (`fetch` tiruan) | Server eksternal membalas HTTP `503` | Mengembalikan `null` | `null` (`cuaca: status 503`) | Lulus |
| 21 | `tests/eksternal/cuaca.test.ts` | `ambilCuaca()` (`fetch` tiruan) | Format JSON berubah (`{ current: { temp: "panas" } }`) | Mengembalikan `null` | `null` (`cuaca: format respons berubah`) | Lulus |
| 22 | `tests/eksternal/cuaca.test.ts` | `ambilCuaca()` (`fetch` tiruan) | Permintaan melampaui batas waktu (`TimeoutError`) | Mengembalikan `null` | `null` (`cuaca: gagal TimeoutError`) | Lulus |
| 23 | `tests/api/cuaca.test.ts` | `GET /api/v1/cuaca` | Layanan cuaca mengembalikan data valid | `200`, `Cache-Control: no-store`, body `{ suhuC: 30, waktu: "2026-10-16T15:30" }` | `200`, `no-store`, body sesuai | Lulus |
| 24 | `tests/api/cuaca.test.ts` | `GET /api/v1/cuaca` | Layanan cuaca gagal (`ambilCuaca` mengembalikan `null`) | `503`, `application/problem+json` | `503`, `application/problem+json` | Lulus |

**Tingkat Kelulusan:** **24 / 24 kasus uji lulus (100%)** pada **7 endpoint** API serta unit layanan eksternal. Basis data pengembangan (`produk`) terverifikasi tidak tersentuh oleh pengujian (`Kos: 12 baris, Ulasan: 4 baris` baik sebelum maupun sesudah uji).

### b. Keluaran `npm run test:run` dan `npx @redocly/cli lint docs/api/openapi.yaml`

**Keluaran `npm run test:run` (`vitest run`):**
```text
 RUN  v5.1.2 D:/PEM WEB/Tubes/kosibu

 ✓ tests/api/kos.test.ts > GET dan POST /api/v1/kos > GET 200 berisi satu kos beserta metadata paginasi 246ms
 ✓ tests/api/kos.test.ts > GET dan POST /api/v1/kos > GET 400 menolak parameter kueri di luar batas openapi.yaml 7ms
 ✓ tests/api/kos.test.ts > GET dan POST /api/v1/kos > POST 201, header Location, dan cache ditandai basi 10ms
 ✓ tests/api/kos.test.ts > POST /api/v1/kos menolak masukan salah > JSON rusak 4ms
 ✓ tests/api/kos.test.ts > POST /api/v1/kos menolak masukan salah > nama kosong 5ms
 ✓ tests/api/kos.test.ts > POST /api/v1/kos menolak masukan salah > tipe di luar pilihan 4ms
 ✓ tests/api/kos.test.ts > POST /api/v1/kos menolak masukan salah > nama kos sudah terdaftar 14ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > GET 200 untuk kos yang ada 206ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > GET 400 untuk id bukan bilangan bulat positif 6ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > GET 404 untuk kos yang tidak ada 6ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > PATCH 200 mengubah sebagian field dan menandai cache basi 11ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > PATCH 422 untuk nama kosong 5ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > PATCH 404 untuk kos yang tidak ada 10ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > DELETE 204 menandai cache basi, lalu GET 404 14ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > DELETE 404 untuk kos yang tidak ada 7ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id} > DELETE 409 bila kos masih memiliki ulasan 9ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id}/ulasan > GET 200 mengembalikan daftar ulasan kos yang ada 13ms
 ✓ tests/api/kos-id.test.ts > /api/v1/kos/{id}/ulasan > GET 404 untuk kos yang tidak ada 5ms
 ✓ tests/eksternal/cuaca.test.ts > ambilCuaca dengan fetch tiruan > mengembalikan suhu dari respons valid 26ms
 ✓ tests/eksternal/cuaca.test.ts > ambilCuaca dengan fetch tiruan > null bila layanan membalas 503 1ms
 ✓ tests/eksternal/cuaca.test.ts > ambilCuaca dengan fetch tiruan > null bila format respons berubah 1ms
 ✓ tests/eksternal/cuaca.test.ts > ambilCuaca dengan fetch tiruan > null bila waktu tunggu habis 1ms
 ✓ tests/api/cuaca.test.ts > GET /api/v1/cuaca > 200 dan no-store bila data tersedia 26ms
 ✓ tests/api/cuaca.test.ts > GET /api/v1/cuaca > 503 Problem Details bila layanan gagal 1ms

 Test Files  4 passed (4)
      Tests  24 passed (24)
   Start at  17:45:16
   Duration  3.11s (import 61%, tests 30%, transform 7%, worker 2%)
```

**Keluaran `npx @redocly/cli lint docs/api/openapi.yaml`:**
```text
validating docs\api\openapi.yaml...
docs\api\openapi.yaml: validated in 59ms

Woohoo! Your API description is valid. 🎉
You have 1 warning.
```
*(Catatan: 1 peringatan `operation-4xx-response` pada `GET /api/v1/cuaca` wajar karena endpoint tersebut tidak menerima parameter masukan dari klien sehingga hanya mengembalikan `200` atau `503`, dengan 0 error).*

### c. Tautan Koleksi Postman yang Diperbarui
- **Koleksi Postman v2.1 (Mencakup 6 Endpoint Modul 8 + `GET /api/v1/cuaca` Modul 9):** [`docs/api/kosibu-modul-09.postman_collection.json`](../api/kosibu-modul-09.postman_collection.json)

### d. Bukti Uji Mutasi (Saat Kode Dirusak dan Setelah Dikembalikan)

1. **Saat Kode Dirusak Sementara** (`POST` pada `app/api/v1/kos/route.ts` diubah agar gagal validasi Zod mengembalikan `400` alih-alih `422`):
   ```text
    ❯ tests/api/kos.test.ts (7 tests | 2 failed) 281ms
      ✓ GET dan POST /api/v1/kos (3)
      ❯ POST /api/v1/kos menolak masukan salah (4)
        ✓ JSON rusak 5ms
        × nama kosong 12ms
        × tipe di luar pilihan 6ms
        ✓ nama kos sudah terdaftar 13ms

   ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

    FAIL  tests/api/kos.test.ts > POST /api/v1/kos menolak masukan salah > nama kosong
    FAIL  tests/api/kos.test.ts > POST /api/v1/kos menolak masukan salah > tipe di luar pilihan
   AssertionError: expected 400 to be 422 // Object.is equality

   - Expected
   + Received

   - 422
   + 400

    Test Files  1 failed | 3 passed (4)
         Tests  2 failed | 22 passed (24)
   ```

2. **Setelah Kode Dikembalikan ke `galatValidasi(hasil.error)` (`422`):**
   ```text
    Test Files  4 passed (4)
         Tests  24 passed (24)
   ```

---

## 5. Keputusan Teknis

### a. Pemisahan Data Bersama vs Data per Pengguna dan Profil `cacheLife("hours")`
Keputusan penyimpanan *cache* di sisi server merupakan keputusan keamanan sekaligus performa. Hanya **data bersama** yang nilainya identik bagi seluruh pengunjung anonim—yakni daftar katalog kos publik pada `daftarKosPublik()`—yang ditandai dengan direktif `"use cache"`. Data spesifik pengguna (seperti catatan kriteria idaman dan sesi login admin) tidak pernah dimasukkan ke `"use cache"` agar masukan satu pengguna tidak pernah tersaji kepada pengguna lain. Untuk `daftarKosPublik()`, dipilih profil **`cacheLife("hours")`** (*stale* 5 menit, *revalidate* 1 jam, *expire* 1 hari) karena daftar properti kos jarang berubah dari menit ke menit tetapi sangat sering dibaca oleh pencari kos; sementara perubahan mendadak tetap ditangani melalui pembatalan berbasis tag `cacheTag("kos")`. Sebaliknya, data suhu Open-Meteo tidak memakai `"use cache"`, melainkan dirender di dalam batas `<Suspense>` tersendiri dan dikirim dengan `Cache-Control: no-store` pada endpoint `/api/v1/cuaca` agar nilai suhu tidak usang, nilai kegagalan `null` tidak ikut ter-*cache*, dan keterlambatan jaringan pihak ketiga hingga 3 detik tidak menghambat pemuatan kerangka halaman katalog.

### b. Pemilihan `revalidateTag("kos", "max")` Dibanding `{ expire: 0 }` atau `updateTag`
Pada Route Handler `POST /api/v1/kos`, `PATCH /api/v1/kos/{id}`, dan `DELETE /api/v1/kos/{id}`, pembatalan *cache* dilakukan dengan **`revalidateTag("kos", "max")`** tepat setelah operasi Prisma berhasil (dan tidak pernah dipanggil pada cabang galat `400`/`404`/`409`/`422`).
- Argumen kedua `"max"` menerapkan strategi *stale-while-revalidate* (RFC 9111): sebagaimana terlihat pada pengamatan empat waktu di Bagian 2, muat ulang pertama sesaat setelah `PATCH` langsung dilayani cepat menggunakan entri *cache* lama tanpa memaksa pengunjung menunggu kueri basis data, sementara Next.js memperbarui *cache* di latar belakang sehingga muat ulang kedua langsung menampilkan data baru beserta waktu pengambilan baru.
- Opsi `{ expire: 0 }` tidak dipilih karena katalog kos bukan data sensitif/kritis yang wajib lenyap pada milidetik yang sama dengan konsekuensi menahan permintaan pengunjung berikutnya sampai kueri PostgreSQL selesai.
- Fungsi `updateTag("kos")` tidak digunakan di Route Handler karena pada Next.js 16 `updateTag` hanya tersedia di dalam *Server Action* untuk kebutuhan *read-your-own-writes* formulir, sedangkan pemanggilan satu argumen `revalidateTag("kos")` sudah usang (*deprecated*).

### c. Pemilihan Teknik Tiruan (`vi.stubGlobal` vs `vi.mock`) dan Isolasi Basis Data Uji
Pengujian otomatis menerapkan dua tingkat tiruan sesuai batas tanggung jawab masing-masing lapisan:
1. **`vi.stubGlobal("fetch", vi.fn(...))` pada `tests/eksternal/cuaca.test.ts`:** Mengganti fungsi `fetch` pada objek global Node.js sehingga seluruh kode asli di dalam `ambilCuaca()` tetap dieksekusi—mulai dari perakitan parameter `URLSearchParams` (`current=temperature_2m`), pembacaan `res.ok`, validasi `SkemaCuaca.safeParse`, hingga penangkapan `DOMException("habis", "TimeoutError")`—tanpa melakukan koneksi internet nyata.
2. **`vi.mock("@/lib/eksternal/cuaca", ...)` pada `tests/api/cuaca.test.ts`:** Mengganti keseluruhan modul layanan cuaca pada tingkat sistem modul agar pengujian Route Handler `GET /api/v1/cuaca` berfokus murni pada pemetaan nilai kembalian `Cuaca` → `200 OK` (`Cache-Control: no-store`) dan `null` → `503` (`application/problem+json`).
3. **`vi.mock("next/cache", ...)` dan `vi.mock("server-only", () => ({}))`:** Diperlukan karena Vitest berjalan di lingkungan Node murni di luar *runtime* server Next.js, sekaligus memungkinkan pemeriksaan `expect(revalidateTag).toHaveBeenCalledWith("kos", "max")` pada mutasi berhasil dan `not.toHaveBeenCalled()` pada seluruh kasus galat.
4. **Isolasi Basis Data `produk_test` dan Domain `.invalid`:** Konfigurasi `loadEnv(mode, process.cwd(), "")` pada `vitest.config.mts` memuat `.env.test` (`produk_test` dan `https://api.open-meteo.invalid/v1/forecast` sesuai RFC 6761) dengan `fileParallelism: false`, sehingga pembersihan `beforeEach` tidak saling berbenturan antar-berkas uji dan data pada basis data pengembangan `produk` tetap aman 100%.

---

## 6. Kendala dan Penyelesaian

1. **Properti `request.nextUrl.searchParams` bernilai `undefined` saat Route Handler dipanggil langsung dari Vitest:**
   - *Penyebab:* Handler `GET /api/v1/kos` dari Modul 8 semula bertipe `NextRequest` dan mengakses `request.nextUrl.searchParams`, sedangkan pengujian Vitest mengirim objek Web `new Request("http://localhost/api/v1/kos")` standar yang tidak memiliki properti tambahan `nextUrl`.
   - *Penyelesaian:* Memperbaiki tanda tangan handler di `app/api/v1/kos/route.ts` menjadi `GET(request: Request)` dan mengurai parameter kueri melalui API Web standar `new URL(request.url).searchParams` tanpa mengubah kontrak spesifikasi `openapi.yaml`.
2. **Galat paket `server-only` ketika menjalankan Vitest di lingkungan Node:**
   - *Penyebab:* Baik `lib/prisma.ts` maupun `lib/eksternal/cuaca.ts` memuat `import "server-only";`, yang dirancang melempar galat bila dieksekusi di luar *bundler* komponen server Next.js.
   - *Penyelesaian:* Menambahkan `vi.mock("server-only", () => ({}));` di bagian atas berkas uji yang mengimpor modul tersebut.
3. **Urutan pengosongan data sintetis pada `beforeEach` akibat relasi `onDelete: Restrict`:**
   - *Penyebab:* Skema Prisma menetapkan `onDelete: Restrict` pada `Ulasan.kosId → Kos.id`, sehingga `prisma.kos.deleteMany()` akan gagal apabila uji sebelumnya menyisakan data `Ulasan` (seperti pada skenario uji `DELETE 409`).
   - *Penyelesaian:* Menjalankan `await prisma.ulasan.deleteMany()` terlebih dahulu sebelum `await prisma.kos.deleteMany()` di dalam `beforeEach`, disertai penjaga yang memastikan `process.env.DATABASE_URL` memuat `produk_test`.
4. **Konflik *peer dependency* `@types/node` saat memasang `vitest@5.1.2`:**
   - *Penyebab:* Proyek awal masih memakai `@types/node@^20`, sedangkan Vitest 5 pada Node.js 24 mensyaratkan `@types/node` versi `^22.0.0 || >=24.0.0`.
   - *Penyelesaian:* Memperbarui `@types/node` ke `^24` agar selaras dengan lingkungan Node.js 24 LTS yang digunakan pada praktikum.

---

## 7. Catatan Pemanfaatan AI

- **Alat / Nama Agent:** Antigravity (Google DeepMind).
- **Perintah Utama (Ringkasan Prompt per Bagian):**
  1. *Pemetaan Awal & Cabang Kerja:* Mempelajari struktur proyek Kosibu (`package.json`, `next.config.ts`, `prisma/schema.prisma`, `app/api/v1`, `lib/api/problem.ts`, `docs/api/openapi.yaml`, `app/kos`), memetakan entitas utama `Kos` dan `Ulasan`, serta menyiapkan branch `praktikum/modul-09`.
  2. *Persiapan Modul 9:* Memasang `server-only`, `vitest`, `vite`, `vite-tsconfig-paths`, dan `dotenv-cli`; membuat basis data uji terpisah `produk_test` beserta `.env.test`; dan menerapkan migrasi melalui skrip `npm run db:test`.
  3. *Bagian 1 (Layanan Eksternal):* Menyusun `.env.example`, `lib/eksternal/cuaca.ts` (dengan `server-only`, `AbortSignal.timeout(3000)`, `res.ok`, Zod `safeParse`, dan fallback `null`), `app/api/v1/cuaca/route.ts` (`200` `no-store` / `503` Problem Details), serta spesifikasi `/cuaca` di `docs/api/openapi.yaml`.
  4. *Bagian 2 (Cache Components & Revalidasi):* Mengaktifkan `cacheComponents: true` dan `partialPrefetching: true` di `next.config.ts`, membuat `daftarKosPublik()` bertanda `"use cache"`, `cacheLife("hours")`, dan `cacheTag("kos")` di `lib/layanan/kos.ts`, menampilkan waktu pengambilan di `app/kos/page.tsx`, serta menambahkan `revalidateTag("kos", "max")` pada handler `POST`, `PATCH`, dan `DELETE`.
  5. *Bagian 3 (Kondisi Antarmuka):* Membuat `components/KartuCuaca.tsx` di dalam `<Suspense>` tersendiri, `app/kos/loading.tsx`, dan `app/kos/error.tsx`, lalu mendokumentasikan tangkapan layar kondisi memuat, sebagian, dan galat.
  6. *Bagian 4 (Pengujian Route Handler):* Mengonfigurasi `vitest.config.mts`, menyusun tabel rencana uji dari `docs/api/openapi.yaml`, dan menulis 18 uji integrasi pada `tests/api/kos.test.ts` serta `tests/api/kos-id.test.ts` di atas basis data `produk_test`.
  7. *Bagian 5 & Dokumen Teknis:* Menulis `tests/eksternal/cuaca.test.ts` (`vi.stubGlobal`) dan `tests/api/cuaca.test.ts` (`vi.mock`), menjalankan uji mutasi `422 → 400`, menjalankan verifikasi akhir, serta menyusun kerangka laporan `docs/praktikum/modul-09.md`.
- **Bagian yang Digunakan:**
  - Kode konsumsi layanan eksternal dan komponen antarmuka: `lib/eksternal/cuaca.ts`, `app/api/v1/cuaca/route.ts`, `components/KartuCuaca.tsx`, `lib/layanan/kos.ts`, `app/kos/page.tsx`, `app/kos/loading.tsx`, dan `app/kos/error.tsx`.
  - Pembaruan revalidasi & kompatibilitas `Request` standar pada `app/api/v1/kos/route.ts` dan `app/api/v1/kos/[id]/route.ts`, serta penambahan path `/cuaca` pada `docs/api/openapi.yaml`.
  - Konfigurasi dan kode pengujian otomatis Vitest: `vitest.config.mts`, `tests/api/kos.test.ts`, `tests/api/kos-id.test.ts`, `tests/eksternal/cuaca.test.ts`, dan `tests/api/cuaca.test.ts`, serta draf dokumentasi teknis pada `docs/praktikum/modul-09.md`.
- **Cara Memverifikasinya:**
  1. Menjalankan `npm run test:run` hingga seluruh **24 kasus uji pada 4 berkas uji lulus (100%)**, serta membandingkan jumlah baris basis data pengembangan `produk` sebelum dan sesudah uji (tetap `12 Kos` dan `4 Ulasan`).
  2. Melakukan **uji mutasi** dengan mengubah sementara status gagal validasi `POST /api/v1/kos` dari `422` menjadi `400` dan memastikan uji `"nama kosong"` gagal dengan `AssertionError: expected 400 to be 422`, lalu memulihkan kode dan memverifikasi ulang dengan `git diff` serta `npm run test:run`.
  3. Menjalankan pemeriksaan statis `npx tsc --noEmit`, `npm run lint`, dan `npx @redocly/cli lint docs/api/openapi.yaml` hingga seluruhnya lulus tanpa galat.
  4. Menguji langsung endpoint `GET /api/v1/cuaca` menggunakan `curl.exe -i` pada kondisi normal (`200 OK`, `cache-control: no-store`) maupun saat diarahkan ke domain `.invalid` (`503 Service Unavailable`, `application/problem+json`), serta mengamati langsung perubahan waktu cache dan ketiga kondisi antarmuka pada halaman `/kos` di peramban.

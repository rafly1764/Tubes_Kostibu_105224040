# Dokumen Teknis Modul 8 — RESTful API dengan Route Handlers

Nama/NIM   : Muhammad Rafly / 105224040  
Repositori : https://github.com/rafly1764/Tubes_Kostibu_105224040

---

## 1. Daftar Endpoint

Enam operasi endpoint di bawah `/api/v1` diimplementasikan pada entitas utama `Kos` dan entitas berelasinya `Ulasan` sesuai skema Prisma dari Modul 6.

| No | Metode | Path | Kebutuhan Fungsional | Aman (*Safe*) | Idempoten | Kode Status yang Mungkin |
| :-: | :--- | :--- | :--- | :-: | :-: | :--- |
| 1 | `GET` | `/api/v1/kos` | `KF-01` — Daftar & filter katalog kos berpaginasi | Ya | Ya | `200`, `400` |
| 2 | `POST` | `/api/v1/kos` | `KF-02` — Penambahan data properti kos baru | Tidak | Tidak | `201`, `400`, `409`, `422` |
| 3 | `GET` | `/api/v1/kos/{id}` | `KF-03` — Detail satu properti kos berdasarkan ID | Ya | Ya | `200`, `400`, `404` |
| 4 | `PATCH` | `/api/v1/kos/{id}` | `KF-04` — Pembaruan sebagian data/ketersediaan kos | Tidak | Tidak dijamin | `200`, `400`, `404`, `409`, `422` |
| 5 | `DELETE` | `/api/v1/kos/{id}` | `KF-05` — Penghapusan kos tanpa ulasan (`Restrict`) | Tidak | Ya | `204`, `400`, `404`, `409` |
| 6 | `GET` | `/api/v1/kos/{id}/ulasan` | `KF-06` — Daftar seluruh ulasan milik suatu kos | Ya | Ya | `200`, `400`, `404` |

> Metode yang tidak diekspor pada path di atas (seperti `PUT /api/v1/kos/{id}`) otomatis dijawab **`405 Method Not Allowed`** oleh Next.js, sedangkan `OPTIONS` otomatis dibuat beserta header `Allow`.

---

## 2. Implementasi Route Handler dan Validasi

### a. Struktur Folder `app/api/v1` dan Isi `lib/api/problem.ts`

```text
app/
└── api/
    └── v1/
        └── kos/
            ├── route.ts                 # GET, POST (/api/v1/kos)
            └── [id]/
                ├── route.ts             # GET, PATCH, DELETE (/api/v1/kos/{id})
                └── ulasan/
                    └── route.ts         # GET (/api/v1/kos/{id}/ulasan)
lib/
├── skema.ts                             # Skema Zod 4 bersama (Formulir & API)
└── api/
    └── problem.ts                       # Helper Problem Details RFC 9457
```

Isi [`lib/api/problem.ts`](../../lib/api/problem.ts) memuat empat helper sesuai langkah praktikum:
- `problem(status, title, extra)`: Mengembalikan `Response.json({ type: "about:blank", title, status, ...extra })` dengan status HTTP terkait dan header eksplisit `Content-Type: application/problem+json`.
- `galatValidasi(error)`: Menguraikan `z.ZodError` menggunakan `z.flattenError(error)` menjadi respons `422 Unprocessable Content` dengan `detail` dan objek `errors` per field.
- `bacaJson(request)`: Membaca `await request.json()` di dalam `try/catch`; jika *body* bukan JSON yang sah, mengembalikan `{ ok: false, res }` berisi respons `400 Bad Request`.
- `bacaId(params)`: Melakukan `await params` lalu memvalidasi `id` melalui `skemaId.safeParse()`; mengembalikan angka bulat positif atau `null`.

```ts
// lib/api/problem.ts
import { z } from "zod";
import { skemaId } from "@/lib/skema";

export function problem(
  status: number,
  title: string,
  extra: Record<string, unknown> = {},
) {
  return Response.json(
    { type: "about:blank", title, status, ...extra },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

export function galatValidasi(error: z.ZodError) {
  const { formErrors, fieldErrors } = z.flattenError(error);
  return problem(422, "Unprocessable Content", {
    detail: formErrors[0] ?? "Data tidak lolos validasi.",
    errors: fieldErrors,
  });
}

export async function bacaJson(request: Request) {
  try {
    return { ok: true as const, data: (await request.json()) as unknown };
  } catch {
    const res = problem(400, "Bad Request", {
      detail: "Body harus JSON yang valid.",
    });
    return { ok: false as const, res };
  }
}

export async function bacaId(params: Promise<{ id: string }>) {
  const hasil = skemaId.safeParse((await params).id);
  return hasil.success ? hasil.data : null;
}
```

### b. Skema Zod yang Dipakai (`lib/skema.ts`)

Aturan dasar field `Kos` ditulis sekali pada `skemaKosDasar` di [`lib/skema.ts`](../../lib/skema.ts) sehingga dipakai bersama oleh *Server Actions* (Modul 5 & 7) dan *Route Handlers* (Modul 8):
- **Body JSON:**
  - `skemaKosDasar`: `nama` (`trim`, min 3, maks 80 karakter), `tipe` (`z.enum(["Putra", "Putri", "Campuran"])`), dan `deskripsi` (`trim`, maks 500 karakter).
  - `skemaKosBaru`: `skemaKosDasar.extend({ tersedia: z.boolean().default(true) })` untuk `POST /api/v1/kos`.
  - `skemaKosUbah`: `skemaKosDasar.extend({ tersedia: z.boolean() }).partial().refine((o) => Object.keys(o).length > 0, ...)` untuk `PATCH /api/v1/kos/{id}` agar minimal satu field dikirim.
- **Parameter Path:**
  - `skemaId = z.coerce.number().int().positive()` menolak `abc`, `0`, `-3`, maupun `1.5`.
- **Parameter Kueri:**
  - `skemaKueriKos`: `halaman` (`int >= 1`, default `1`), `batas` (`int 1..50`, default `10`), dan `tipe` (`enum` opsional).

### c. Aturan Pemetaan Hasil ke Kode Status
- **`400 Bad Request`:** Bentuk permintaan rusak sebelum aturan bisnis dijalankan, yaitu *body* bukan JSON yang valid (`bacaJson` gagal), parameter path `{id}` bukan bilangan bulat positif (`bacaId` menghasilkan `null`), atau parameter kueri tidak valid (`batas=500`).
- **`404 Not Found`:** Parameter `{id}` valid, tetapi rekaman `Kos` tidak ditemukan di basis data (`findUnique` bernilai `null` atau Prisma melempar `P2025` saat `PATCH`/`DELETE`).
- **`409 Conflict`:** Operasi bertentangan dengan keadaan data saat ini di basis data, yaitu `DELETE` pada `Kos` yang masih memiliki data `Ulasan` (`jumlahUlasan > 0`), atau `POST`/`PATCH` dengan `nama` kos yang sudah terdaftar (`P2002`).
- **`422 Unprocessable Content`:** Sintaks JSON valid, tetapi isi field tidak lolos aturan skema Zod (`skemaKosBaru` atau `skemaKosUbah`, termasuk pengiriman objek kosong `{}` pada `PATCH`).

---

## 3. Format Galat Problem Details

Berikut adalah contoh respons lengkap (header dan *body* `application/problem+json` sesuai RFC 9457) untuk kode status `400`, `404`, `409`, dan `422`:

### a. Contoh `400 Bad Request`
```http
HTTP/1.1 400 Bad Request
content-type: application/problem+json
Date: Wed, 02 Dec 2026 16:13:44 GMT

{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "Body harus JSON yang valid."
}
```

### b. Contoh `404 Not Found`
```http
HTTP/1.1 404 Not Found
content-type: application/problem+json
Date: Wed, 02 Dec 2026 16:13:45 GMT

{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "Kos 99999 tidak ditemukan."
}
```

### c. Contoh `409 Conflict`
```http
HTTP/1.1 409 Conflict
content-type: application/problem+json
Date: Wed, 02 Dec 2026 16:13:45 GMT

{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "Kos 19 masih memiliki 1 ulasan."
}
```

### d. Contoh `422 Unprocessable Content`
```http
HTTP/1.1 422 Unprocessable Entity
content-type: application/problem+json
Date: Wed, 02 Dec 2026 16:13:44 GMT

{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "Data tidak lolos validasi.",
  "errors": {
    "nama": ["Nama kos minimal 3 karakter."],
    "tipe": ["Tipe kos tidak dikenal."]
  }
}
```

---

## 4. Spesifikasi OpenAPI

- **Tautan Spesifikasi:** [`docs/api/openapi.yaml`](../api/openapi.yaml)
- **Konfigurasi Lint:** [`redocly.yaml`](../../redocly.yaml)
- **Pratinjau Dokumentasi HTML:** [`docs/api/index.html`](../api/index.html)

### Keluaran `npx @redocly/cli lint` dan Tampilan Dokumentasi HTML
```text
$ npx @redocly/cli lint docs/api/openapi.yaml
validating docs\api\openapi.yaml...
docs\api\openapi.yaml: validated in 32ms

Woohoo! Your API description is valid. 🎉
```

*(Tangkapan layar pratinjau `docs/api/index.html` yang menampilkan keenam operasi API Kosibu)*
![Dokumentasi OpenAPI Redoc Kosibu](./modul8-openapi.png)

### Selisih Antara Spesifikasi dan Kode Beserta Perbaikannya
1. **Batas karakter `komentar` pada skema `Ulasan` (`500` vs `280`):** Pada penyusunan awal `docs/api/openapi.yaml`, field `komentar` pada skema `Ulasan` sempat ditulis `maxLength: 500`, sedangkan di `lib/skema.ts` (dan `FormUlasan.tsx`) batas maksimumnya adalah `280` karakter. **Perbaikan:** Menyesuaikan `maxLength` pada `components.schemas.Ulasan.properties.komentar` menjadi `280`.
2. **Respons `409` pada `POST /kos` dan `PATCH /kos/{id}`:** Karena model `Kos` di `prisma/schema.prisma` memiliki kendala `@unique` pada kolom `nama`, pengiriman nama kembar memicu `P2002` yang ditangani handler sebagai `409 Conflict`. **Perbaikan:** Menambahkan kode status `"409"` pada `responses` operasi `post` dan `patch` di `docs/api/openapi.yaml` agar sesuai penuh dengan implementasi handler.

---

## 5. Hasil Pengujian Manual

Pengujian dijalankan terhadap server lokal dengan data hasil `npx prisma db seed` (di mana `Kos Mawar` memiliki `id = 19` beserta 1 ulasan berelasi, dan operasi `POST` menghasilkan `id = 40` pada header `Location`).

### a. Tabel Kasus Uji Manual (16 Kasus Uji)

| No | Permintaan | Status Harapan | Status Aktual | Lulus / Gagal |
| :-: | :--- | :-: | :-: | :-: |
| 1 | `GET /api/v1/kos?halaman=1&batas=2` | `200` | `200` | Lulus |
| 2 | `GET /api/v1/kos?batas=500` | `400` | `400` | Lulus |
| 3 | `POST /api/v1/kos` (`{"nama":"Kos Uji Curl","tipe":"Putri","deskripsi":"Hunian nyaman..."}`) | `201` | `201` | Lulus |
| 4 | `POST /api/v1/kos` (`'{"nama":'`) | `400` | `400` | Lulus |
| 5 | `POST /api/v1/kos` (`{"nama":"ab","tipe":"Asrama","deskripsi":"x"}`) | `422` | `422` | Lulus |
| 6 | `POST /api/v1/kos` (`{"nama":"Kos Mawar","tipe":"Putri","deskripsi":"Duplikasi nama kos"}`) | `409` | `409` | Lulus |
| 7 | `GET /api/v1/kos/19` | `200` | `200` | Lulus |
| 8 | `GET /api/v1/kos/abc` | `400` | `400` | Lulus |
| 9 | `GET /api/v1/kos/99999` | `404` | `404` | Lulus |
| 10 | `PATCH /api/v1/kos/40` (`{"tersedia":false}`) | `200` | `200` | Lulus |
| 11 | `PATCH /api/v1/kos/19` (`{}`) | `422` | `422` | Lulus |
| 12 | `PUT /api/v1/kos/19` | `405` | `405` | Lulus |
| 13 | `DELETE /api/v1/kos/40` *(kos tanpa ulasan)* | `204` | `204` | Lulus |
| 14 | `DELETE /api/v1/kos/40` *(diulang kedua kali)* | `404` | `404` | Lulus |
| 15 | `DELETE /api/v1/kos/19` *(kos masih memiliki ulasan)* | `409` | `409` | Lulus |
| 16 | `GET /api/v1/kos/19/ulasan` | `200` | `200` | Lulus |

- **Persentase Kasus Lulus:** **16 / 16 kasus lulus (100%)** *(target minimal 90%)*.

### b. Tangkapan Layar Pengujian Endpoint dan Asersi Kode Status

*(Tangkapan layar ringkasan asersi 16 kasus uji beserta inspeksi respons Problem Details `422` & `409`)*
![Ringkasan Asersi 16 Kasus Uji API Kosibu](./modul8-runner.png)

*(Tangkapan layar respons JSON langsung `GET /api/v1/kos?halaman=1&batas=2` di peramban)*
![Respons JSON GET Daftar Kos](./modul8-api-kos.png)

### c. Keluaran `curl -i`

```http
# 1. GET /api/v1/kos?halaman=1&batas=2 -> 200 OK
HTTP/1.1 200 OK
content-type: application/json

{"data":[{"id":2,"nama":"Kos Garuda","tipe":"Putra","deskripsi":"Akses 24 jam, parkir luas.","tersedia":true,"dibuatPada":"2026-11-04T08:33:20.147Z"},{"id":9,"nama":"Kos Bintang","tipe":"Putra","deskripsi":"Tes","tersedia":true,"dibuatPada":"2026-11-08T07:15:33.331Z"}],"meta":{"halaman":1,"batas":2,"total":12}}

# 2. GET /api/v1/kos?batas=500 -> 400 Bad Request
HTTP/1.1 400 Bad Request
content-type: application/problem+json

{"type":"about:blank","title":"Bad Request","status":400,"detail":"Parameter kueri tidak valid.","errors":{"batas":["Too big: expected number to be <=50"]}}

# 3. POST /api/v1/kos -> 201 Created + Location
HTTP/1.1 201 Created
content-type: application/json
location: /api/v1/kos/40

{"id":40,"nama":"Kos Uji Curl","tipe":"Putri","deskripsi":"Hunian nyaman dekat kampus untuk pengujian API.","tersedia":true,"dibuatPada":"2026-12-02T16:13:44.556Z"}

# 4. POST /api/v1/kos (JSON rusak) -> 400 Bad Request
HTTP/1.1 400 Bad Request
content-type: application/problem+json

{"type":"about:blank","title":"Bad Request","status":400,"detail":"Body harus JSON yang valid."}

# 5. POST /api/v1/kos (tidak lolos validasi) -> 422 Unprocessable Content
HTTP/1.1 422 Unprocessable Entity
content-type: application/problem+json

{"type":"about:blank","title":"Unprocessable Content","status":422,"detail":"Data tidak lolos validasi.","errors":{"nama":["Nama kos minimal 3 karakter."],"tipe":["Tipe kos tidak dikenal."]}}

# 8 & 9. GET /api/v1/kos/abc (400) & GET /api/v1/kos/99999 (404)
HTTP/1.1 400 Bad Request
content-type: application/problem+json

{"type":"about:blank","title":"Bad Request","status":400,"detail":"id harus bilangan bulat positif."}

HTTP/1.1 404 Not Found
content-type: application/problem+json

{"type":"about:blank","title":"Not Found","status":404,"detail":"Kos 99999 tidak ditemukan."}

# 10 & 11. PATCH /api/v1/kos/40 (200) & PATCH /api/v1/kos/19 dengan {} (422)
HTTP/1.1 200 OK
content-type: application/json

{"id":40,"nama":"Kos Uji Curl","tipe":"Putri","deskripsi":"Hunian nyaman dekat kampus untuk pengujian API.","tersedia":false,"dibuatPada":"2026-12-02T16:13:44.556Z"}

HTTP/1.1 422 Unprocessable Entity
content-type: application/problem+json

{"type":"about:blank","title":"Unprocessable Content","status":422,"detail":"Kirim minimal satu field yang diubah.","errors":{}}

# 12. PUT /api/v1/kos/19 -> 405 Method Not Allowed
HTTP/1.1 405 Method Not Allowed

# 13 & 14. DELETE /api/v1/kos/40 pertama (204) lalu diulang (404)
HTTP/1.1 204 No Content

HTTP/1.1 404 Not Found
content-type: application/problem+json

{"type":"about:blank","title":"Not Found","status":404,"detail":"Kos 40 tidak ditemukan."}

# 15 & 16. DELETE /api/v1/kos/19 berulasan (409) & GET /api/v1/kos/19/ulasan (200)
HTTP/1.1 409 Conflict
content-type: application/problem+json

{"type":"about:blank","title":"Conflict","status":409,"detail":"Kos 19 masih memiliki 1 ulasan."}

HTTP/1.1 200 OK
content-type: application/json

{"data":[{"id":3,"namaPenyewa":"Pengguna Uji","nilai":4,"komentar":"Ulasan sintetis untuk pengujian Modul 7.","dibuatPada":"2026-11-19T23:20:35.946Z","kosId":19}]}
```

---

## 6. Keputusan Teknis dan Kendala

### a. Pemilihan `400 Bad Request` vs `422 Unprocessable Content` (RFC 9110 & RFC 9457)
Merujuk **RFC 9110 Bagian 15.5.1 (`400`)** dan **Bagian 15.5.21 (`422`)**, `400 Bad Request` dikembalikan ketika bentuk sintaks permintaan itu sendiri rusak sehingga tidak dapat diurai menjadi masukan yang utuh—misalnya *body* gagal di-*parse* oleh `request.json()`, parameter path `id=abc` bukan bilangan bulat positif, atau parameter kueri `batas=500` melanggar batas parameter URL. Sebaliknya, `422 Unprocessable Content` dipilih ketika server berhasil mengurai sintaks JSON (`bacaJson` sukses), tetapi nilai semantik di dalamnya melanggar aturan validasi domain pada Zod (seperti `nama` hanya 2 karakter, `tipe` di luar enum `TipeKos`, atau `PATCH` dengan `{}`). Sesuai **RFC 9457 Bagian 3.2**, respons `422` menyertakan properti ekstensi `errors` dari `z.flattenError()` agar klien memperoleh daftar pesan per *field* secara terstruktur.

### b. Pemilihan `409 Conflict` pada `DELETE` (RFC 9110)
Relasi `Ulasan` ke `Kos` di `prisma/schema.prisma` menggunakan aturan `onDelete: Restrict` agar data ulasan penyewa tidak ikut terhapus secara diam-diam. Berdasarkan **RFC 9110 Bagian 15.5.10 (`409 Conflict`)**, status `409` tepat digunakan saat permintaan tidak dapat dipenuhi karena bertentangan dengan keadaan (*state*) resource saat ini di server—yakni masih terdapat rekaman `Ulasan` yang merujuk `kosId` tersebut. Dengan memeriksa `prisma.ulasan.count({ where: { kosId: id } })` sebelum menghapus, server memberi tahu klien alasan konflik secara aman tanpa menimbulkan galat `500` (`P2003`). Untuk kos tanpa ulasan, `DELETE` pertama mengembalikan `204` dan `DELETE` ulang mengembalikan `404`, sehingga sifat **idempoten `DELETE` (RFC 9110 Bagian 9.2.2)** tetap terjaga karena keadaan akhir di server sama-sama menunjukkan resource tersebut tidak ada.

### c. Batas Maksimum Paginasi (`batas <= 50`)
Pada `skemaKueriKos`, parameter `batas` dibatasi `min(1).max(50)` dengan nilai bawaan `10`. Tanpa batas maksimum di sisi server, klien dapat mengirim `batas=1000000` dalam satu permintaan sehingga membebani memori server dan kueri PostgreSQL. Selain itu, pembacaan `findMany` dan `count` dijalankan dalam satu `prisma.$transaction` agar nilai `meta.total` selalu konsisten dengan potongan data halaman yang dikirim.

### d. Struktur Path dan Versi Kontrak (`/api/v1/kos` dan `/api/v1/kos/{id}/ulasan`)
Di Next.js App Router, berkas `route.ts` tidak boleh berada pada segmen folder yang sama dengan `page.tsx` (`app/kos/page.tsx` dan `app/kos/[id]/page.tsx` sudah dipakai halaman antarmuka). Oleh sebab itu seluruh endpoint ditempatkan di bawah `/api/v1/` menggunakan kata benda resource (`kos`) sesuai prinsip identifikasi resource **RFC 9110 Bagian 7.1**. Segmen `v1` menyatakan versi kontrak API agar penambahan field opsional tidak merusak klien lama, sedangkan perubahan yang merusak kontrak kelak dapat dipisahkan ke `/api/v2`. Adapun `/api/v1/kos/{id}/ulasan` dipilih sebagai *nested resource* karena ulasan diambil dalam konteks kepemilikan satu kos tertentu.

### e. Kendala dan Penyelesaian
- **Perbedaan tipe `tersedia` antara formulir dan JSON API:** Formulir HTML pada Modul 5/7 mengirim string `"true"`/`"false"` (`z.stringbool()`), sedangkan API menerima boolean JSON murni (`z.boolean()`). Diselesaikan dengan memisahkan `skemaKosDasar` lalu menurunkannya menjadi `skemaKos` (untuk Server Action) dan `skemaKosBaru`/`skemaKosUbah` (untuk Route Handler).
- **Tanda kutip `curl` di Windows PowerShell:** PowerShell memperlakukan tanda kutip tunggal/ganda berbeda dari Git Bash sehingga JSON bisa terbaca rusak. Diselesaikan dengan menjalankan pengujian memakai `curl.exe` dengan argumen yang tepat.

---

## 7. Catatan Pemanfaatan AI

- **Alat:** Antigravity (Gemini).
- **Perintah Utama:** *"Terapkan langkah-langkah yang ada di Modul 8 ke dalam Kosibu sesuai skema Prisma yang sudah ada dan susun `docs/praktikum/modul-08.md` mengikuti rubrik penilaian."*
- **Bagian yang Digunakan:**
  - Penyusunan `skemaKosDasar`, `skemaKosBaru`, `skemaKosUbah`, `skemaKueriKos`, dan `skemaId` pada `lib/skema.ts`, serta keempat helper Problem Details pada `lib/api/problem.ts`.
  - Implementasi enam operasi Route Handler pada `app/api/v1/kos/route.ts`, `app/api/v1/kos/[id]/route.ts`, dan `app/api/v1/kos/[id]/ulasan/route.ts`.
  - Penyusunan `docs/api/openapi.yaml`, `redocly.yaml`, dan kerangka laporan `docs/praktikum/modul-08.md`.
- **Cara Memverifikasinya:**
  1. Menjalankan `npx tsc --noEmit` dan `npm run lint` hingga keduanya selesai tanpa galat maupun peringatan.
  2. Menjalankan `npx @redocly/cli lint docs/api/openapi.yaml` hingga tampil pesan *"Woohoo! Your API description is valid."* dan membuka hasil `docs/api/index.html` untuk memastikan keenam operasi tampil lengkap.
  3. Menjalankan `npx prisma db seed` dan menguji langsung ke-16 kasus permintaan `curl.exe -i` terhadap server lokal hingga memperoleh kelulusan 16/16 (100%) sesuai tabel pada Bagian 5.

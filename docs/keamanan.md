# Dokumen Keamanan dan Matriks Akses — Kosibu

Dokumen ini mendefinisikan kebijakan autentikasi, matriks akses berbasis peran (*Role-Based Access Control* / RBAC), dan aturan kepemilikan objek (*object-level ownership*) pada produk **Kosibu**.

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
- **Cakupan Kueri (`cakupanKos(p)`):**
  - Untuk `PENGGUNA`: mengembalikan `{ pemilikId: p.id }` sehingga kueri `findMany`, `findFirst`, `updateMany`, dan `deleteMany` hanya menyentuh kos miliknya sendiri.
  - Untuk `ADMIN`: memiliki izin `kos:kelola-semua` sehingga `cakupanKos(p)` mengembalikan `{}` dan dapat mengelola seluruh properti kos, termasuk kos lama tanpa `pemilikId`.
- **Kode Status HTTP:**
  - **`401 Unauthorized`**: Belum masuk atau sesi tidak sah.
  - **`403 Forbidden`**: Sesi sah, tetapi peran tidak memiliki izin pada matriks RBAC.
  - **`404 Not Found`**: Objek tidak ada atau dimiliki oleh pengguna lain (mencegah kebocoran informasi / *ID enumeration*).

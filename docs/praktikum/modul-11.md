# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web

Nama/NIM   : Muhammad Rafly / 105224040  
Repositori : https://github.com/rafly1764/Tubes_Kostibu_105224040  
Branch     : `praktikum/modul-11`

---

## 1. Pernyataan Batas Etis dan Lingkungan Uji

### a. Pernyataan Batas Etis
Seluruh kegiatan reproduksi celah keamanan dan pengujian *payload* pada Modul 11 ini dilaksanakan secara ketat dengan batas etis berikut:
1. **Target Pengujian:** Hanya dilakukan terhadap aplikasi milik sendiri (**Kosibu**) yang berjalan secara lokal di `http://localhost:3000`. Tidak ada permintaan atau *payload* pengujian yang dikirim ke produk mahasiswa lain, layanan publik, situs kampus, maupun server yang di-*deploy* pihak lain.
2. **Data dan Akun Uji:** Seluruh akun dan data properti uji bersifat sintetis menggunakan domain cadangan `@contoh.test`, tanpa menggunakan data pribadi nyata.
3. **Kebersihan Kode dan Rahasia:** Kode rentan sementara yang digunakan untuk mengambil bukti *sebelum* selalu ditandai `// LAB, RENTAN` dan langsung dihapus sebelum *commit*. Folder `.lab/` (penyimpanan sementara *cookie* sesi `curl`) dicantumkan di [`.gitignore`](../../.gitignore) sehingga tidak pernah masuk ke repositori.
4. ***Responsible Disclosure*:** Apabila ditemukan celah keamanan pada repositori atau aplikasi pihak lain, celah tersebut tidak dieksploitasi melainkan dilaporkan secara pribadi kepada pemilik repositori atau asisten praktikum.

### b. Lingkungan Uji dan Akun Sintetis
- **Target lokal:** `http://localhost:3000` (basis data pengembangan `produk`, basis data uji Vitest `produk_test`).
- **Versi perangkat lunak:**
  - `Node.js`: `v24.21.0`
  - `next`: `16.4.2` saat inisialisasi (≥ `16.3.8`), diperbarui ke `16.5.3` setelah `npm audit fix` (A03)
  - `better-auth`: `1.7.30`
  - `@prisma/client`: `7.10.1`
- **Akun sintetis (`@contoh.test`):**
  - **Ani Lab** (`ani@contoh.test`, peran `PENGGUNA`): memiliki 2 data `Kos` di basis data lokal — `id = 42` (`Kos Panel Ani Aktif`, `tersedia: true`) dan `id = 43` (`Kos Rahasia Ani Nonaktif`, `tersedia: false`).
  - **Budi Lab** (`budi@contoh.test`, peran `PENGGUNA`): pengguna non-pemilik yang dipakai untuk menguji IDOR dan *brute-force* login.
  - **Admin Lab** (`admin@contoh.test`, peran `ADMIN` via `npx tsx prisma/jadikan-admin.ts admin@contoh.test`): digunakan untuk memverifikasi cakupan lintas-kepemilikan bagi peran `ADMIN`.

---

## 2. Matriks Akses dan Uji Akses Tidak Sah (A01)

### a. Matriks Akses Produk Kosibu (Diperbarui dari Modul 10)
Merujuk [`docs/keamanan.md`](../keamanan.md), setiap pintu data — baik Server Action maupun Route Handler API `/api/v1/kos` — menerapkan prinsip *deny by default* dan *object-level ownership*:

| Izin (`resource:aksi`) | Rute / Server Action | Tamu | PENGGUNA | ADMIN |
| :--- | :--- | :-: | :-: | :-: |
| `kos:lihat-publik` | `GET /api/v1/kos`, `/kos`, `/kos/[id]` | Ya | Ya | Ya |
| `cuaca:lihat` | `GET /api/v1/cuaca`, `KartuCuaca` | Ya | Ya | Ya |
| `kos:lihat-milik` | `/dasbor` | 401 | Ya | Ya |
| `kos:buat` | `POST /api/v1/kos`, `buatKos` | 401 | Ya | Ya |
| `kos:ubah-milik` | `PATCH /api/v1/kos/[id]`, `ubahKos` | 401 | Ya (hanya `pemilikId === p.id`) | Ya |
| `kos:hapus-milik` | `DELETE /api/v1/kos/[id]`, `hapusKos` | 401 | Ya (hanya `pemilikId === p.id`) | Ya |
| `kos:kelola-semua` | `PATCH`/`DELETE /api/v1/kos/[id]` milik pengguna lain | 401 | 404 | Ya |
| `pengguna:lihat` | `GET /api/v1/pengguna` | 401 | 403 | Ya |

### b. Hasil Uji `PATCH /api/v1/kos/42` (Budi terhadap Kos Milik Ani)
- **Sebelum Mitigasi ([`docs/bukti/a01-sebelum.txt`](../bukti/a01-sebelum.txt)):**
  Saat handler sementara hanya memeriksa `ambilSesi()` tanpa filter `pemilikId`, permintaan `PATCH` Budi berhasil mengubah nama `Kos 42` milik Ani:
  ```http
  HTTP/1.1 200 OK
  content-type: application/json

  {"id":42,"nama":"Diubah oleh Budi","tipe":"Putri","deskripsi":"Kos nyaman milik Ani untuk uji lab.","tersedia":true,"dibuatPada":"2026-12-17T22:52:04.948Z","pemilikId":"0rZOuByEwCXB7pEo7a0qCfn7YBeE3p4T"}
  ```
- **Mitigasi ([`app/api/v1/kos/[id]/route.ts`](../../app/api/v1/kos/%5Bid%5D/route.ts) & [`lib/skema.ts`](../../lib/skema.ts)):**
  - Validasi `id` dengan `skemaId` (`z.coerce.number().int().positive()`) dan body dengan `skemaKosUbah` (`z.strictObject(...).partial()`) sehingga properti asing seperti `pemilikId` ditolak (`422`).
  - Cakupan dinamis berbasis peran: `const cakupan = p.peran === "ADMIN" ? {} : { pemilikId: p.id };`
  - Eksekusi atomik: `prisma.kos.updateMany({ where: { id, ...cakupan }, data: hasil.data })`. Bila `count === 0`, mencatat `catatKejadian("akses_ditolak", { userId: p.id, kosId: id, rute: "PATCH /api/v1/kos/[id]" })` dan mengembalikan `404 Not Found` berformat *Problem Details*.
- **Sesudah Mitigasi ([`docs/bukti/a01-sesudah.txt`](../bukti/a01-sesudah.txt)):**
  - Permintaan Budi ditolak:
    ```http
    HTTP/1.1 404 Not Found
    content-type: application/problem+json

    {"type":"about:blank","title":"Not Found","status":404,"detail":"Kos 42 tidak ditemukan."}
    ```
  - Verifikasi kontrol tidak mematahkan akses sah: `PATCH /api/v1/kos/42` oleh **Ani** (`PENGGUNA` pemilik) menghasilkan `HTTP/1.1 200 OK`, dan oleh **Admin** (`ADMIN`) juga menghasilkan `HTTP/1.1 200 OK`.

### c. Keluaran Uji Regresi Vitest ([`tests/api/kos-idor.test.ts`](../../tests/api/kos-idor.test.ts))
Perintah: `npx vitest run tests/api/kos-idor.test.ts --reporter=verbose`
```text
 RUN  v5.1.2 D:/PEM WEB/Tubes/kosibu

stderr | tests/api/kos-idor.test.ts > PATCH /api/v1/kos/[id] (IDOR & Cakupan Admin) > Budi (PENGGUNA) tidak dapat mengubah kos milik Ani (IDOR)
{"waktu":"2026-12-20T13:40:51.606Z","jenis":"akses_ditolak","userId":"u-budi","kosId":1,"rute":"PATCH /api/v1/kos/[id]"}

 ✓ tests/api/kos-idor.test.ts > PATCH /api/v1/kos/[id] (IDOR & Cakupan Admin) > tanpa sesi menghasilkan 401 19ms
 ✓ tests/api/kos-idor.test.ts > PATCH /api/v1/kos/[id] (IDOR & Cakupan Admin) > Budi (PENGGUNA) tidak dapat mengubah kos milik Ani (IDOR) 6ms
 ✓ tests/api/kos-idor.test.ts > PATCH /api/v1/kos/[id] (IDOR & Cakupan Admin) > ADMIN dapat mengubah kos milik Ani tanpa pembatasan pemilikId 1ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

---

## 3. Analisis dan Mitigasi Injection (A05)

### a. SQL Injection pada Pencarian Kos (`GET /api/v1/kos?q=`)
- **Kode Rentan (sementara saat lab, telah dihapus):**
  ```ts
  // LAB, RENTAN: masukan disambung langsung ke string SQL
  export async function cariKos(q: string) {
    return prisma.$queryRawUnsafe(
      `SELECT id, nama, tipe, deskripsi, tersedia FROM "Kos"
       WHERE tersedia = true AND nama ILIKE '%${q}%'`,
    );
  }
  ```
- **Payload Uji:**
  ```bash
  curl -s -G --data-urlencode "q=%' OR 1=1 -- " http://localhost:3000/api/v1/kos
  ```
- **Bukti Sebelum ([`docs/bukti/a05-sql-sebelum.txt`](../bukti/a05-sql-sebelum.txt)):**
  Karena prioritas operator `AND` lebih tinggi dari `OR`, klausa `WHERE` berubah menjadi `tersedia = true AND nama ILIKE '%%' OR 1=1 --%'`. Akibatnya seluruh **14 baris** bocor, termasuk **3 kos dengan `tersedia: false`** (antara lain `id: 43` `Kos Rahasia Ani Nonaktif`):
  ```json
  {"id":43,"nama":"Kos Rahasia Ani Nonaktif","tipe":"Putri","deskripsi":"Kos belum dipublikasikan milik Ani (tersedia false).","tersedia":false}
  ```
- **Kode Perbaikan ([`lib/dal/kos.ts`](../../lib/dal/kos.ts) & [`lib/skema.ts`](../../lib/skema.ts)):**
  Parameter `q` dibatasi dengan Zod `q: z.string().trim().max(50).optional()`, lalu kueri dijalankan melalui *query builder* terparameter Prisma:
  ```ts
  export async function cariKos(q: string) {
    return prisma.kos.findMany({
      where: {
        tersedia: true,
        nama: { contains: q, mode: "insensitive" },
      },
      select: { id: true, nama: true, tipe: true, deskripsi: true, tersedia: true },
      orderBy: { id: "asc" },
      take: 50,
    });
  }
  ```
- **Bukti Sesudah ([`docs/bukti/a05-sql-sesudah.txt`](../bukti/a05-sql-sesudah.txt)):**
  Payload `%' OR 1=1 -- ` diperlakukan sebagai nilai string biasa (*prepared statement parameter*), sehingga mengembalikan larik kosong dan tidak membocorkan data tersembunyi (pencarian normal `q=Panel` tetap mengembalikan `Kos Panel Ani Aktif`):
  ```json
  {"data":[]}
  ```

### b. Stored XSS pada Halaman Detail Kos (`/kos/42`)
- **Payload Uji:** `<img src=x onerror="alert('XSS ' + document.domain)">` disimpan pada kolom `deskripsi` milik `Kos 42` (`Kos Panel Ani Aktif`).
- **Bukti Sebelum ([`docs/bukti/a05-xss-sebelum.png`](../bukti/a05-xss-sebelum.png)):**
  Saat [`app/kos/[id]/page.tsx`](../../app/kos/%5Bid%5D/page.tsx) sementara memakai `dangerouslySetInnerHTML`, elemen `<img src="x" onerror="...">` dirender aktif sebagai HTML (ikon gambar rusak muncul di bawah judul) dan memicu dialog JavaScript `"XSS localhost"`.

  ![Bukti Stored XSS Sebelum Mitigasi](../bukti/a05-xss-sebelum.png)

- **Kode Perbaikan ([`app/kos/[id]/page.tsx`](../../app/kos/%5Bid%5D/page.tsx)):**
  `dangerouslySetInnerHTML` dihapus sepenuhnya dan diganti *rendering* teks JSX standar React yang otomatis meng-*escape* karakter HTML, dengan baris baru ditangani oleh CSS `whitespace-pre-line`:
  ```tsx
  {/* AMAN: React meng-escape teks; baris baru diatur oleh CSS */}
  <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-600">
    {kos.deskripsi}
  </p>
  ```
- **Bukti Sesudah ([`docs/bukti/a05-xss-sesudah.png`](../bukti/a05-xss-sesudah.png)):**
  Setelah halaman dimuat ulang, tidak ada dialog yang muncul (`imgCount: 0`) dan payload tampil sebagai teks literal biasa yang aman.

  ![Bukti Stored XSS Sesudah Mitigasi](../bukti/a05-xss-sesudah.png)

- **Audit Kode Sisa:** Perintah `git grep -n -E "dangerouslySetInnerHTML|queryRawUnsafe|executeRawUnsafe|LAB, RENTAN" -- app lib components tests scripts` menghasilkan **0 temuan** (keluaran kosong).

---

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

### a. Security Headers & CSP (A02)
Pemeriksaan dilakukan menggunakan skrip otomatis [`scripts/cek-header.mjs`](../../scripts/cek-header.mjs) terhadap `http://localhost:3000/`.

- **Bukti Sebelum ([`docs/bukti/a02-sebelum.txt`](../bukti/a02-sebelum.txt), exit code `1`):**
  ```text
  HILANG content-security-policy
  HILANG x-content-type-options
  HILANG referrer-policy
  HILANG permissions-policy
  BOCOR  x-powered-by: Next.js
  ```
- **Konfigurasi Mitigasi ([`next.config.ts`](../../next.config.ts)):**
  Memasang `poweredByHeader: false` serta `async headers()` untuk seluruh rute (`source: "/(.*)"`):
  - `Content-Security-Policy`:
    ```text
    default-src 'self'; script-src 'self' 'unsafe-inline'[ 'unsafe-eval' saat dev]; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
    ```
  - `X-Content-Type-Options: nosniff` (mencegah *MIME sniffing*).
  - `Referrer-Policy: strict-origin-when-cross-origin` (membatasi kebocoran path URL pada header `Referer` lintas-asal).
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()` (menonaktifkan API perangkat yang tidak digunakan Kosibu).
- **Bukti Sesudah ([`docs/bukti/a02-sesudah.txt`](../bukti/a02-sesudah.txt), exit code `0`):**
  ```text
  OK     content-security-policy
  OK     x-content-type-options
  OK     referrer-policy
  OK     permissions-policy
  ```
  Header `X-Powered-By: Next.js` sudah tidak muncul pada respons `curl -I http://localhost:3000`.

### b. Pemeriksaan Secrets
| Perintah | Hasil | Status |
| :--- | :--- | :---: |
| `git ls-files \| Select-String -Pattern "\.env"` | Hanya `.env.example` (tanpa nilai rahasia) | Aman |
| `git log --all --oneline -- .env .env.local` | Kosong (0 commit) | Aman |
| `Select-String -Path .env.local -Pattern "NEXT_PUBLIC_"` | Kosong (tidak ada rahasia terekspos ke bundel klien) | Aman |

### c. Audit Dependensi dan Rantai Pasok (A03)
- **Bukti Sebelum ([`docs/bukti/a03-sebelum.txt`](../bukti/a03-sebelum.txt)):**
  `npm audit --omit=dev --audit-level=high` menemukan **6 kerentanan** (`1 critical`, `3 high`, `2 moderate`):
  - `cross-spawn` `7.0.0 - 7.1.0` (*critical*, *command/argument injection* di Windows) — dapat diperbaiki via `npm audit fix`.
  - `next` `16.0.0 - 16.4.4` (*moderate*, 7 advisory cache/cookie/SVG) — dapat diperbaiki via `npm audit fix`.
  - `semver` `7.0.0 - 7.8.5` (*moderate*, ReDoS) — dapat diperbaiki via `npm audit fix`.
  - `effect <=3.22.0` → `@prisma/config` → `prisma` (*high*, ReDoS pada `Schema.TemplateLiteral`) — hanya menawarkan `npm audit fix --force` (menurunkan `prisma` ke `6.12.0`, *breaking change*).
- **Tindakan Mitigasi:** Menjalankan `npm audit fix` (tanpa `--force`), lalu `npm ci` untuk memverifikasi instalasi deterministik dari `package-lock.json`, `npx prisma generate`, serta `npm audit signatures`.
- **Bukti Sesudah ([`docs/bukti/a03-sesudah.txt`](../bukti/a03-sesudah.txt)):**
  - Seluruh kerentanan `critical` (`cross-spawn`) dan `moderate` (`next` naik ke **`16.5.3`**, `semver` teratasi) **berhasil ditutup (0 temuan)**.
  - **`npm audit signatures`:** `555 packages have verified registry signatures` dan `177 packages have verified attestations`.
  - **Triase Temuan Tersisa (`effect <=3.22.0` via `@prisma/config` → `prisma`):** Tidak dijalankan `--force` karena akan merusak skema dan adaptor Prisma 7 (`prisma@7.10.1` → `6.12.0`). Selain itu, `@prisma/config` dan CLI `prisma` hanya berjalan saat *build*/migrasi konfigurasi dan tidak memproses masukan pengguna pada runtime HTTP. Rencana tindak lanjut: memperbarui paket Prisma begitu rilis patch Prisma 7 menaikkan dependensi `effect`.

---

## 5. Autentikasi dan Log Keamanan (A07, A09)

### a. Rate Limiting Percobaan Login (A07)
- **Bukti Sebelum ([`docs/bukti/a07-sebelum.txt`](../bukti/a07-sebelum.txt)):**
  Delapan percobaan kata sandi salah terhadap `budi@contoh.test` pada `POST /api/auth/sign-in/email` seluruhnya dibalas `401` (`8×401`) karena *rate limiting* Better Auth secara bawaan tidak aktif di mode *development*.
  Pesan galat untuk `budi@contoh.test` (terdaftar) dan `tidakada@contoh.test` (tidak terdaftar) sudah seragam: `{"message":"Invalid email or password","code":"INVALID_EMAIL_OR_PASSWORD"}`.
- **Mitigasi ([`lib/auth.ts`](../../lib/auth.ts)):**
  Menambahkan konfigurasi `rateLimit` pada `betterAuth(...)`:
  ```ts
  rateLimit: {
    enabled: true, // bawaan hanya aktif di produksi
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  ```
- **Bukti Sesudah ([`docs/bukti/a07-sesudah.txt`](../bukti/a07-sesudah.txt)):**
  Percobaan ke-1 sampai ke-5 dibalas `401`, sedangkan percobaan ke-6 sampai ke-8 dibalas **`429 Too Many Requests`** dengan header `x-retry-after: 60`:
  ```text
  401
  401
  401
  401
  401
  429
  429
  429
  ```

### b. Log Kejadian Keamanan Terstruktur (A09)
- **Implementasi:** Modul server-only [`lib/log-keamanan.ts`](../../lib/log-keamanan.ts) menyediakan `catatKejadian(jenis, data)` berbasis `JSON.stringify` dan `samarkanEmail(email)`. Dipanggil pada `hooks.after` Better Auth di [`lib/auth.ts`](../../lib/auth.ts) untuk `login_gagal` serta pada [`app/api/v1/kos/[id]/route.ts`](../../app/api/v1/kos/%5Bid%5D/route.ts) untuk `akses_ditolak`.
- **Bukti Sesudah ([`docs/bukti/a09-sesudah.txt`](../bukti/a09-sesudah.txt)):**
  ```json
  {"waktu":"2026-12-20T13:39:32.385Z","jenis":"login_gagal","email":"b***@contoh.test","rute":"/sign-in/email"}
  {"waktu":"2026-12-20T13:39:32.530Z","jenis":"login_gagal","email":"b***@contoh.test","rute":"/sign-in/email"}
  {"waktu":"2026-12-20T13:39:32.649Z","jenis":"login_gagal","email":"b***@contoh.test","rute":"/sign-in/email"}
  {"waktu":"2026-12-20T13:39:32.766Z","jenis":"login_gagal","email":"b***@contoh.test","rute":"/sign-in/email"}
  {"waktu":"2026-12-20T13:39:32.882Z","jenis":"login_gagal","email":"b***@contoh.test","rute":"/sign-in/email"}
  {"waktu":"2026-12-20T13:39:35.134Z","jenis":"akses_ditolak","userId":"mRWtD3P8qlZ0OUQ2O665QDcLeZIywX0H","kosId":42,"rute":"PATCH /api/v1/kos/[id]"}
  ```
- **Data yang Sengaja Tidak Dicatat:** Kata sandi (*plaintext* maupun *hash*), isi header `Cookie`, token sesi (`better-auth.session_token`), `BETTER_AUTH_SECRET`, `DATABASE_URL`, dan alamat email lengkap (disamarkan menjadi `b***@contoh.test`).

---

## 6. Ringkasan Risiko, Keputusan Teknis, dan Hasil Regresi

### a. Tautan Tabel Risiko
Ringkasan enam kategori OWASP Top 10:2025 (A01, A05 SQL, A05 XSS, A02, A03, A07, A09) beserta tautan bukti sebelum dan sesudah tersimpan lengkap pada **[`docs/keamanan.md`](../keamanan.md)**.

### b. Keputusan Teknis Utama
1. **Memilih `prisma.kos.updateMany` dengan filter `pemilikId` (A01):** Berbeda dengan `update()` yang hanya menerima *unique key* (`id`), `updateMany()` mengizinkan filter gabungan `{ id, pemilikId: p.id }` langsung di tingkat kueri PostgreSQL secara atomik. Pendekatan ini menghilangkan celah *check-then-act* (TOCTOU), tidak mungkin memodifikasi baris pengguna lain, sekaligus tetap luwes mendukung peran `ADMIN` melalui cakupan dinamis `{}`. Validasi `z.strictObject` ditambahkan untuk mencegah *mass assignment* pada kolom sensitif seperti `pemilikId`.
2. **Memilih Respons `404 Not Found` dibanding `403 Forbidden` saat IDOR (A01):** Mengacu RFC 9110 §15.5.4–15.5.5, mengembalikan `403` untuk kos milik orang lain dan `404` untuk kos yang tidak ada memungkinkan penyerang memetakan ID yang valid (*ID enumeration*). Dengan menyamakan keduanya ke `404 Not Found` (sambil mencatat kejadian aslinya ke log `akses_ditolak` di server), keberadaan data milik pengguna lain tetap terlindungi.
3. **Memilih CSP Statis dibanding CSP Berbasis *Nonce* (A02):** Kosibu mengaktifkan `cacheComponents: true` dan `partialPrefetching: true` di Next.js 16 (Modul 9). CSP berbasis *nonce* menuntut pembangkitan *nonce* unik per permintaan di `proxy.ts`, yang memaksa seluruh halaman dirender dinamis sehingga menonaktifkan manfaat *caching* katalog publik. CSP statis dengan `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, dan `'unsafe-eval'` yang hanya aktif saat `NODE_ENV === "development"` menjaga arsitektur cache tetap optimal sembari menutup vektor *clickjacking*, *plugin injection*, dan pembajakan formulir.
4. **Memilih Batas *Rate Limit* 5 Percobaan per 60 Detik per IP (A07):** Batas 5 percobaan per menit pada `/sign-in/email` lebih ketat dalam jendela satu menit dibanding bawaan Better Auth (3 per 10 detik, atau hingga 18 percobaan per menit), sehingga efektif memperlambat *brute-force* namun tetap memberi ruang bagi pengguna sah yang salah ketik sandi beberapa kali. `enabled: true` dipasang eksplisit agar kontrol dapat diuji langsung di lingkungan *development*.
5. **Format Log JSON Satu Baris dan Penyaringan Data Sensitif (A09):** Memakai `JSON.stringify` menghasilkan satu baris terstruktur yang mudah diparsing oleh sistem pemantauan sekaligus otomatis meng-*escape* karakter baris baru (`\n`, `\r`) sehingga kebal terhadap *log forging/injection*. Email disamarkan dan kredensial/token dilarang dicatat agar berkas log tidak berubah menjadi sumber kebocoran data baru.

### c. Risiko yang Belum Ditutup
- **`Strict-Transport-Security` (HSTS):** Baru aman dipasang setelah aplikasi diakses melalui HTTPS pada tahap *deployment* (pekan 14).
- **Eksekusi *Inline Script/Event Handler* di CSP Statis:** Karena masih memuat `'unsafe-inline'`, pertahanan utama terhadap XSS saat ini bertumpu pada *escaping* bawaan JSX React; peningkatan ke CSP berbasis *nonce* menjadi opsi penguatan berikutnya.
- **Penyimpanan *Rate Limit* di Memori:** Hitungan *rate limit* hilang saat server restart dan tidak tersinkronisasi jika aplikasi dijalankan pada lebih dari satu instans; di produksi perlu diganti penyimpanan Redis/basis data.
- **Temuan Transitive `effect <=3.22.0` (`@prisma/config` → `prisma`):** Menunggu pembaruan resmi dari Prisma 7 tanpa *downgrade* breaking ke Prisma 6.
- **Pemeriksaan Header `Origin` (CSRF Lapis Tambahan):** Dapat ditambahkan pada Route Handler mutasi berbasis cookie sebagai penguatan lanjutan.

### d. Hasil Uji Regresi Lengkap (Bagian 5)
| Pemeriksaan | Hasil |
| :--- | :--- |
| `npx tsc --noEmit` | Lulus (0 galat) |
| `npm run lint` | Lulus (0 galat) |
| `npx vitest run` | **7/7 berkas uji, 37/37 pengujian lulus** (termasuk `kos-idor.test.ts`, `hapus-kos.test.ts`, `kos.test.ts`, `kos-id.test.ts`, `otorisasi.test.ts`, `cuaca.test.ts`) |
| `node scripts/cek-header.mjs` | Exit code `0` (4 `OK`, tanpa `x-powered-by`) |
| `npm audit --omit=dev --audit-level=high` | 0 *critical*, 0 *moderate*, sisa `effect` tertriase (`npm audit signatures`: 555/555 valid) |
| `git grep -n -E "dangerouslySetInnerHTML\|queryRawUnsafe\|executeRawUnsafe\|LAB, RENTAN" -- app lib components tests scripts` | Kosong (0 temuan) |

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan:** Antigravity (model Gemini) pada editor lokal.
- **Perintah / Prompt utama yang digunakan:**
  1. Menjalankan tahapan Persiapan, Bagian 1 (A01 IDOR dengan peran `ADMIN`), dan Bagian 2 (A05 SQL Injection & Stored XSS) berdasarkan dokumen *Panduan Prompting Antigravity — Modul 11 PAW (Dengan Peran Admin)* (Prompt 1, 2A, 2B, dan 3).
  2. Memeriksa kesesuaian repositori terhadap rubrik penilaian Modul 11 Bagian H dan mengidentifikasi bagian yang belum dikerjakan (A02, A03, A07, A09, `docs/keamanan.md`, dan `docs/praktikum/modul-11.md`).
  3. Melanjutkan implementasi dan pengambilan bukti sebelum–sesudah untuk Bagian 3 (A02 & A03), Bagian 4 (A07 & A09), Bagian 5 (uji regresi & `docs/keamanan.md`), serta menyusun dokumen teknis `docs/praktikum/modul-11.md`.
- **Bagian yang dibantu AI:** Penulisan kode mitigasi pada `app/api/v1/kos/[id]/route.ts`, `lib/dal/kos.ts`, `lib/log-keamanan.ts`, `lib/auth.ts`, `next.config.ts`, `scripts/cek-header.mjs`, pengujian regresi `tests/api/kos-idor.test.ts`, skrip otomasi pengambilan bukti lokal, serta penyusunan `docs/keamanan.md` dan `docs/praktikum/modul-11.md`.
- **Cara verifikasi independen:**
  1. Memeriksa setiap berkas bukti pada `docs/bukti/` (`a01-*`, `a02-*`, `a03-*`, `a05-*`, `a07-*`, `a09-*`) termasuk inspeksi visual tangkapan layar XSS sebelum dan sesudah (`a05-xss-sebelum.png` dan `a05-xss-sesudah.png`).
  2. Menjalankan langsung seluruh perintah verifikasi lokal: `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `node scripts/cek-header.mjs`, `npm audit --omit=dev --audit-level=high`, `npm audit signatures`, serta `git grep` untuk memastikan tidak ada kode rentan maupun rahasia yang tersisa.
  3. Memeriksa `git status` dan `git ls-files` untuk memastikan `.lab/`, `.env.local`, dan `.env.test` tidak ikut ter-commit.

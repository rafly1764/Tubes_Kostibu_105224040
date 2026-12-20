# Inventaris Aset Web Kosibu

## 1. Aset Data
| ID | Nama Aset Data | Deskripsi | Klasifikasi | Keterangan Kriptografi |
|---|---|---|---|---|
| D1 | Data Katalog Kamar | Informasi detail kamar, fasilitas, dan harga sewa. | Publik | Tidak ada |
| D2 | Status Ketersediaan | Status real-time apakah kamar penuh atau tersedia. | Publik | Tidak ada |
| D3 | Kredensial Admin | Username dan password untuk masuk ke Dasbor. | Rahasia | **Dilindungi Kriptografi** (Hashing Password) |
| D4 | Data Sesi Otentikasi | Cookie/Token yang menandakan admin sedang login. | Rahasia | **Dilindungi Kriptografi** (Enkripsi/Tanda Tangan Digital) |

## 2. Aset Komponen (Sistem & Perangkat Lunak)
| ID | Nama Komponen | Deskripsi | Kategori |
|---|---|---|---|
| C1 | Web Browser (Client) | Peramban milik pengunjung atau admin untuk mengakses web. | Eksternal |
| C2 | Web Server (Next.js) | Server utama yang menangani routing dan logika antarmuka. | Server Aplikasi |
| C3 | Formulir Login | Komponen antarmuka (`FormLogin.tsx`) untuk autentikasi. | Modul Internal |
| C4 | Dasbor Admin | Halaman terproteksi untuk melihat/mengelola status kamar. | Modul Internal |
| C5 | Data Store / File | Tempat penyimpanan data kamar (`lib/data.ts`) dan kredensial. | Penyimpanan |


---

## 3. Progress Milestone 3 (`sec-0.3`) — Klasifikasi Data dan Matriks Perlindungan

Pada tahap `sec-0.3`, aset data Kosibu telah bermigrasi penuh ke PostgreSQL 18 + Prisma 7, Better Auth `1.7.30`, dan kriptografi kunci publik Ed25519. Seluruh aset data diklasifikasikan ke dalam **4 kelas sensitivitas** dengan kontrol perlindungan sesuai kelasnya:

| ID | Aset Data | Kelas Data | Perlindungan *At-Rest* | Perlindungan *In-Transit* | Kontrol Akses | Backup & Retensi |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **D1–D2** | Katalog Kos (`Kos`) & Ulasan (`Ulasan`) | **Publik** | PostgreSQL 18 pada `backend_net` terisolasi; integritas listing dibuktikan tanda tangan Ed25519 (`GET /api/v1/kos/{id}/sertifikat`) | HTTPS TLS 1.2/1.3 (`deploy/nginx/kosibu.conf`), HSTS | Baca publik; tulis wajib sesi + kepemilikan `pemilikId` / `ADMIN` | Backup harian `pg_dump` terenkripsi AES-256-GCM + SHA-256 |
| **D5** | Log Keamanan Terpusat (`.lab/security-events.jsonl` / SIEM) | **Internal** | Berkas JSONL di luar repositori (`.gitignore`), email disamarkan (`b***@contoh.test`), tanpa kata sandi/token | TLS 1.2/1.3 saat diteruskan ke collector SIEM | Khusus operator/`ADMIN` | Retensi 90 hari, tidak pernah di-commit ke Git |
| **D3** | Akun & Kredensial (`user`, `account.password`) | **Rahasia** | Hash lambat `scrypt` + *salt* unik per akun (Better Auth); backup dienkripsi AES-256-GCM + HKDF | HTTPS TLS 1.2/1.3, pesan galat netral + rate limit 5/60 detik | Hanya endpoint `/api/v1/pengguna` khusus `ADMIN` (DTO minimal tanpa hash) | Ikut backup terenkripsi AES-256-GCM; plaintext dump segera dihapus |
| **D4** | Sesi Autentikasi (`session`, cookie `better-auth.session_token`) | **Rahasia** | Tabel `session` PostgreSQL (masa berlaku 7 hari, dapat dicabut instan) | Cookie `HttpOnly`, `Secure` (HTTPS), TLS 1.2/1.3 | Terverifikasi di server (`lib/dal.ts`), tidak terbaca JS klien | Dicabut seketika saat logout atau insiden kompromi |
| **D6** | Kunci Privat Ed25519 (`SK_sign`) & Rahasia Env (`.env.local`) | **Sangat Rahasia** | Kunci privat dibungkus **AES-256-GCM + HKDF-SHA256** (`AAD=kosibu:kid:<kid>`, izin berkas `0600`, di luar Git); env tidak pernah di-commit | Tidak pernah ditransmisikan ke klien | Eksklusif proses server (`import "server-only"`); rotasi & kompromi khusus `ADMIN` | Tidak dimasukkan ke repositori; rotasi & pencabutan darurat `COMPROMISED` tersedia |

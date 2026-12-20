# Tugas 3 Kriptografi — Integrasi Kriptografi Kunci Publik dan Manajemen Kunci (v0.3)

Nama/NIM   : Muhammad Rafly / 105224040  
Produk     : **Kosibu** (Sistem Informasi & Katalog Kos)  
Repositori : https://github.com/rafly1764/Tubes_Kostibu_105224040  
Tag Rilis  : `v0.3`

---

## Ringkasan Penunjuk Berkas (Bagian A & Bagian B)

| Bagian | Fokus | Berkas Utama |
| :--- | :--- | :--- |
| **Bagian A** (A1–A3) | Integrasi Tanda Tangan Digital **Ed25519 (RFC 8032)** pada alur utama detail & verifikasi keaslian data kos | [`lib/kripto/tanda-tangan.ts`](../../lib/kripto/tanda-tangan.ts), [`app/api/v1/kos/[id]/sertifikat/route.ts`](../../app/api/v1/kos/%5Bid%5D/sertifikat/route.ts), [`app/api/v1/kos/[id]/sertifikat/verifikasi/route.ts`](../../app/api/v1/kos/%5Bid%5D/sertifikat/verifikasi/route.ts), [`app/kos/[id]/page.tsx`](../../app/kos/%5Bid%5D/page.tsx), [`components/VerifikasiSertifikatKos.tsx`](../../components/VerifikasiSertifikatKos.tsx), [`tests/kripto/tanda-tangan-kos.test.ts`](../../tests/kripto/tanda-tangan-kos.test.ts) |
| **Bagian B** (B1–B4) | Fitur **Sertifikat Verifikasi Kos & Manajemen Siklus Hidup Kunci** (pembangkitan, pembungkusan AES-256-GCM + HKDF, rotasi terjadwal, penanganan kompromi) | [`lib/kripto/manajemen-kunci.ts`](../../lib/kripto/manajemen-kunci.ts), [`app/api/v1/kripto/kunci-publik/route.ts`](../../app/api/v1/kripto/kunci-publik/route.ts), [`app/api/v1/kripto/kunci/rotasi/route.ts`](../../app/api/v1/kripto/kunci/rotasi/route.ts), [`app/api/v1/kripto/kunci/kompromi/route.ts`](../../app/api/v1/kripto/kunci/kompromi/route.ts), [`app/dasbor/page.tsx`](../../app/dasbor/page.tsx), [`components/PanelManajemenKunci.tsx`](../../components/PanelManajemenKunci.tsx), [`tests/kripto/manajemen-kunci.test.ts`](../../tests/kripto/manajemen-kunci.test.ts), [`KEPUTUSAN.md`](../../KEPUTUSAN.md) |
| **Log AI** | Pencatatan penggunaan AI generatif | [`AI_LOG.md`](../../AI_LOG.md) |

---

## BAGIAN A — Integrasi Mekanisme Kunci Publik ke Alur Utama

### A1. Mekanisme Kunci Publik yang Diintegrasikan
Kosibu mengintegrasikan **Tanda Tangan Digital Ed25519 (PureEdDSA, RFC 8032)** menggunakan pustaka standar bawaan `node:crypto` (tanpa menciptakan algoritma baru):
- **Parameter resmi:** Algoritma `ed25519` dengan parameter hash `null` pada `crypto.sign(null, payloadKanonik, privateKey)` dan `crypto.verify(null, payloadKanonik, publicKey, signature)` (sesuai RFC 8032 yang menggunakan SHA-512 internal secara deterministik), menghasilkan kunci publik SPKI DER **44 byte** dan tanda tangan **64 byte** (Base64URL).
- **Kanonikalisasi Payload:** `buatPayloadKanonik()` menyusun objek JSON dengan urutan field tetap (`versi`, `kosId`, `nama`, `tipe`, `deskripsi`, `tersedia`, `pemilikId`, `dibuatPada`, `diterbitkanPada`, `kid`, `fingerprint`) sehingga modifikasi 1 karakter pun langsung mengubah hasil verifikasi.
- **Alur Utama Aplikasi (End-to-End):**
  1. Saat calon penyewa membuka halaman detail [`/kos/[id]`](../../app/kos/%5Bid%5D/page.tsx) atau memanggil `GET /api/v1/kos/{id}/sertifikat`, server mengambil data `Kos` dari PostgreSQL lalu menandatanganinya dengan kunci privat Ed25519 berstatus `ACTIVE`.
  2. Komponen [`VerifikasiSertifikatKos.tsx`](../../components/VerifikasiSertifikatKos.tsx) menampilkan `Key ID (kid)` dan `Sidik Jari Kunci Publik (SHA-256)` langsung di antarmuka halaman detail kos, serta menyediakan tombol interaktif untuk menguji verifikasi sertifikat asli maupun simulasi pemalsuan (*tamper*).
  3. Saat sertifikat dikirim ke `POST /api/v1/kos/{id}/sertifikat/verifikasi`, server menjalankan verifikasi **gagal tertutup (*fail-closed*)**: menolak dengan status `422` (`application/problem+json`) apabila format salah, `kid` tidak dikenal, kunci berstatus `COMPROMISED`, sidik jari SHA-256 tidak cocok, tanda tangan tidak sah, atau data kos di basis data telah berubah.

### A2. Tabel Peran Kunci, Distribusi, dan Alur Data

#### 1. Tabel Peran Kunci
| Kunci / Rahasia | Algoritma & Ukuran | Pembuat | Pemegang | Tujuan | Tempat Penyimpanan | Cara Memastikan Keaslian |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Kunci Privat Penanda Tangan (`SK_sign`)** | Ed25519 (PKCS8 DER, 32-byte seed) | Server Kosibu (`bangkitkanEntriKunciEd25519`) | Eksklusif Server Kosibu (`server-only`) | Menandatangani sertifikat digital data kos (`GET /api/v1/kos/{id}/sertifikat`) | Tersimpan terbungkus AES-256-GCM di `.lab/kosibu-keystore.enc.json` (terabaikan `.gitignore`, tidak pernah di Git/klien) | Terikat pada `kid` melalui AAD `kosibu:kid:<kid>` saat *unwrapping* AES-256-GCM |
| **Kunci Publik Verifikasi (`PK_verify`)** | Ed25519 (SPKI PEM/DER, 44 byte) | Server Kosibu (pasangan `SK_sign`) | Publik (calon penyewa, server verifikasi, pihak ketiga) | Memverifikasi tanda tangan Ed25519 pada sertifikat kos | Registri kunci publik di server & dipublikasikan lewat `GET /api/v1/kripto/kunci-publik` | **Sidik jari `SHA-256` atas SPKI DER** (`SHA256:<base64url>`) yang dihitung ulang saat verifikasi dan dibandingkan dengan `crypto.timingSafeEqual` terhadap registri & payload sertifikat |
| **Rahasia Pembungkus Induk (`KOSIBU_KEY_WRAP_SECRET` / `BETTER_AUTH_SECRET`)** | IKM ≥ 16 byte → HKDF-SHA256 → KEK 256-bit | Operator / Administrator | Eksklusif Server Kosibu (environment variable) | Menurunkan *Key Encryption Key* (KEK) per-kunci via HKDF-SHA256 untuk membungkus `SK_sign` dengan AES-256-GCM | `.env.local` / environment produksi (diabaikan `.gitignore`; hanya nama variabel di `.env.example`) | Validasi panjang minimum & kegagalan dekripsi *Auth Tag* 16 byte AES-256-GCM bila rahasia tidak cocok |

#### 2. Diagram Alur Data dan Distribusi Kunci Publik
```mermaid
flowchart LR
  subgraph Env["Environment Server (.env.local)"]
    IKM["KOSIBU_KEY_WRAP_SECRET"]
  end

  subgraph Server["Server Kosibu (server-only)"]
    KM["Manajer Kunci\n(lib/kripto/manajemen-kunci.ts)"]
    KS[(".lab/kosibu-keystore.enc.json\n(SK_sign terbungkus AES-256-GCM)")]
    DB[("PostgreSQL\nTabel Kos")]
    SIGN["Penandatangan Ed25519\nGET /api/v1/kos/:id/sertifikat"]
    VER["Verifikator Fail-Closed\nPOST /api/v1/kos/:id/sertifikat/verifikasi"]
    REG["Registri Kunci Publik\nGET /api/v1/kripto/kunci-publik"]
  end

  subgraph Actor["Pengguna & Admin"]
    USER["Calon Penyewa / Browser\n(/kos/:id)"]
    ADM["ADMIN\n(/dasbor -> rotasi & kompromi)"]
  end

  IKM -->|"HKDF-SHA256 (salt 16B, info)"| KM
  KM <-->|"Wrap/Unwrap AES-256-GCM (IV 12B, AAD=kid)"| KS
  DB -->|"Data Kos Asli"| SIGN
  KM -->|"SK_sign aktif (ACTIVE)"| SIGN
  SIGN -->|"Sertifikat JSON (payload + kid + SHA256 fingerprint + signature 64B)"| USER
  USER -->|"Kirim sertifikat untuk dicek"| VER
  KM -->|"PK_verify + status + SHA256 fingerprint"| REG
  KM -->|"PK_verify + status (tolak COMPROMISED)"| VER
  DB -->|"Cek kesesuaian data terkini"| VER
  VER -->|"200 TERVERIFIKASI / 422 DITOLAK"| USER
  ADM -->|"POST /rotasi atau /kompromi (RBAC ADMIN)"| KM
```

### A3. Skenario Uji Alur Utama (`tests/kripto/tanda-tangan-kos.test.ts`)
Pengujian otomatis dijalankan pada basis data uji terpisah `produk_test` dengan `npx vitest run tests/kripto/tanda-tangan-kos.test.ts`:

| No | Jenis | Skenario Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 1 | Positif | Penerbitan `GET /api/v1/kos/{id}/sertifikat` & verifikasi `POST .../verifikasi` end-to-end | `200 OK`, algoritma `Ed25519`, signature 64 byte, `valid: true`, `status: "TERVERIFIKASI"` | `200 OK`, `valid: true`, `TERVERIFIKASI` | ✅ Lulus |
| 2 | Positif | Kecocokan `fingerprint` SHA-256 pada registri `GET /api/v1/kripto/kunci-publik` & zero leak kunci privat | `fingerprint` SPKI DER cocok persis, tidak ada string `PRIVATE KEY` maupun `privateKeyTerbungkus` | Cocok persis, kunci privat tidak bocor | ✅ Lulus |
| 3 | Negatif | **Tampering data:** membalik nilai `payload.tersedia` pada sertifikat | `422` (`application/problem+json`), `valid: false`, `alasan: "tanda_tangan_tidak_sah"` | `422`, `tanda_tangan_tidak_sah` | ✅ Lulus |
| 4 | Negatif | **Kunci publik lain:** menandatangani payload memakai kunci Ed25519 penyerang | `422`, `valid: false`, `alasan: "tanda_tangan_tidak_sah"` | `422`, `tanda_tangan_tidak_sah` | ✅ Lulus |
| 5 | Negatif | **Sidik jari palsu:** mengubah nilai `fingerprint` pada sertifikat | `422`, `valid: false`, `alasan: "fingerprint_tidak_cocok"` | `422`, `fingerprint_tidak_cocok` | ✅ Lulus |
| 6 | Negatif | **Key ID tidak dikenal:** menggunakan `kid` yang tidak terdaftar | `422`, `valid: false`, `alasan: "kunci_tidak_dikenal"` | `422`, `kunci_tidak_dikenal` | ✅ Lulus |
| 7 | Negatif | **Data kos berubah di DB:** mengedit `deskripsi` kos setelah sertifikat terbit | `422`, `valid: false`, `alasan: "data_kos_berubah"` | `422`, `data_kos_berubah` | ✅ Lulus |

---

## BAGIAN B — Fitur Kriptografi Berbasis Kebutuhan & Manajemen Kunci

### B1. Rancangan Fitur Berbasis Kebutuhan Pengguna Kosibu
- **Masalah Pengguna:** Calon penyewa kos putri sering menerima salinan rincian kos (status ketersediaan, tipe, atau deskripsi fasilitas) melalui grup pesan atau perantara tidak resmi yang rentan dipalsukan (*listing spoofing / tampering*). Tanpa bukti keaslian kriptografis, calon penyewa tidak dapat memastikan apakah informasi kos tersebut benar-benar berasal dari sistem Kosibu dan masih mutakhir.
- **Pengguna yang Dilayani:**
  1. **Calon Penyewa (Publik):** Dapat memverifikasi keaslian dan integritas data kos pada `/kos/[id]` atau melalui API verifikasi publik.
  2. **Pemilik Kos (`PENGGUNA`):** Data properti kosnya terlindungi reputasinya dari iklan duplikat/palsu.
  3. **Pengelola Sistem (`ADMIN`):** Memiliki kendali penuh atas siklus hidup kunci penanda tangan (rotasi berkala dan pencabutan darurat bila terjadi kompromi) melalui panel `/dasbor` dan API khusus `ADMIN`.
- **Ancaman yang Dihadapi:**
  1. Pemalsuan rincian kos pada sertifikat (*tampering*).
  2. Penyamaran penerbit menggunakan pasangan kunci palsu (*spoofing*).
  3. Kebocoran berkas penyimpanan kunci privat di disk server (*data-at-rest exposure*).
  4. Kompromi kunci privat yang mengharuskan pencabutan seketika tanpa menghentikan layanan secara permanen.
  5. Penyalahgunaan endpoint rotasi/kompromi oleh tamu atau `PENGGUNA` biasa (*privilege escalation*).
- **Cara Kerja Terpadu:** Fitur memadukan **Ed25519 (RFC 8032)** untuk penandatanganan & verifikasi, **SHA-256 SPKI DER** untuk keaslian kunci publik, **AES-256-GCM + HKDF-SHA256** (melanjutkan Kriptografi Tugas 2) untuk membungkus kunci privat saat istirahat dengan `AAD = kosibu:kid:<kid>`, **Registri Kunci Berstatus** (`ACTIVE`, `RETIRED_VERIFY_ONLY`, `COMPROMISED`), serta **RBAC `ADMIN`** (`kripto:kelola-kunci`) dan pencatatan log audit JSON (`lib/log-keamanan.ts`).
- **Asumsi dan Batas Keamanan Eksplisit:**
  - *Asumsi 1:* Rahasia pembungkus (`KOSIBU_KEY_WRAP_SECRET` / `BETTER_AUTH_SECRET`) disimpan hanya di environment server (`.env.local` / secret manager produksi) dan tidak bocor ke repositori maupun klien.
  - *Asumsi 2:* Server aplikasi dan basis data PostgreSQL berada dalam kendali tepercaya saat sertifikat diterbitkan.
  - *Batas Keamanan:* Sertifikat digital menjamin **keaslian penerbit Kosibu dan integritas data digital** sejak diterbitkan hingga diverifikasi; sistem tidak dapat menjamin kondisi fisik bangunan kos di dunia nyata apabila pemilik memasukkan informasi keliru sejak awal. Selain itu, bila penyerang menguasai akses root server beserta environment variable secara bersamaan, penyerang dapat membongkar KEK sehingga untuk skala produksi tinggi diperlukan migrasi ke HSM/Cloud KMS.

### B2. Keputusan Desain dan Perbandingan Alternatif
Perbandingan rinci **3 alternatif algoritma tanda tangan** (`Ed25519` vs `ECDSA P-256` vs `RSA-PSS 2048`) beserta hasil pengukuran benchmark lokal nyata, serta perbandingan **3 alternatif manajemen & penyimpanan kunci** (termasuk konsekuensi dan pemicu peninjauan ulang), didokumentasikan lengkap pada **[`KEPUTUSAN.md`](../../KEPUTUSAN.md)** bagian *Keputusan Desain Kriptografi: Kunci Publik & Manajemen Kunci (Tugas 3 — v0.3)*.

### B3. Dokumentasi Siklus Hidup Kunci & Penanganan Kompromi
Diimplementasikan pada [`lib/kripto/manajemen-kunci.ts`](../../lib/kripto/manajemen-kunci.ts):
1. **Pembangkitan (*Generation*):** `bangkitkanEntriKunciEd25519()` membangkitkan pasangan kunci Ed25519 baru via CSPRNG OS (`crypto.generateKeyPairSync("ed25519")`), menyusun `kid` unik (`kosibu-ed25519-<timestamp>-<random>`), dan menghitung sidik jari `SHA256:<base64url>` dari DER SPKI kunci publik.
2. **Penyimpanan Terbungkus (*Wrapped Storage*):** Kunci privat PKCS8 DER tidak pernah disimpan mentah. `bungkusKunciPrivat()` menurunkan KEK 256-bit via `HKDF-SHA256` (salt acak 16 byte, info `"kosibu:kripto:ed25519-key-wrap:v1"`) dan mengenkripsinya dengan `AES-256-GCM` (IV acak 12 byte, Auth Tag 16 byte, `AAD = "kosibu:kid:<kid>"`) ke `.lab/kosibu-keystore.enc.json` (diabaikan `.gitignore`, izin berkas `0600`).
3. **Rotasi Terjadwal (*Zero-Downtime Rotation*):** Melalui `POST /api/v1/kripto/kunci/rotasi` (khusus `ADMIN`), kunci `ACTIVE` lama diturunkan ke `RETIRED_VERIFY_ONLY` (*grace period* agar sertifikat lama tetap sah diverifikasi), kunci `ACTIVE` baru diterbitkan, dan kejadian dicatat ke log keamanan (`kunci_dirotasi`).
4. **Pencabutan & Penanganan Kompromi (*Compromise Response*):** Melalui `POST /api/v1/kripto/kunci/kompromi` (khusus `ADMIN`) dengan `kid` dan `alasan`:
   - Kunci target langsung ditandai **`COMPROMISED`** beserta `dicabutPada` dan `alasanCabut`.
   - Bila kunci aktif yang dikompromikan, sistem otomatis menerbitkan kunci pengganti baru berstatus **`ACTIVE`**.
   - Setiap sertifikat yang pernah ditandatangani kunci `COMPROMISED` **seketika ditolak gagal tertutup** (`422`, `alasan: "kunci_dikompromikan"`), sedangkan sertifikat baru yang diterbitkan ulang dengan kunci pengganti langsung valid (`200`).
   - Kejadian dicatat ke log keamanan JSON (`kunci_dikompromikan`) tanpa memuat materi kunci privat.

### B4. Uji Fitur & Bukti Manfaat (`tests/kripto/manajemen-kunci.test.ts`)
Pengujian dijalankan dengan `npx vitest run tests/kripto/manajemen-kunci.test.ts`:

| No | Skenario Uji Fitur | Hasil yang Diharapkan | Hasil Aktual | Status |
| :-: | :--- | :--- | :--- | :---: |
| 1 | **Manfaat Sebelum vs Sesudah Fitur:** listing polos tanpa tanda tangan vs sertifikat Ed25519 | Listing polos tidak mendeteksi pemalsuan nama; sesudah fitur, sertifikat asli `200` dan yang dipalsukan ditolak `422` (`tanda_tangan_tidak_sah`) | Terbukti sesuai harapan | ✅ Lulus |
| 2 | **Pembungkusan Kunci Privat (AES-256-GCM + HKDF):** buka valid vs AAD (`kid`) salah vs rahasia salah | Ciphertext berbeda dari DER mentah; dekripsi valid cocok; AAD salah atau rahasia salah melempar galat (*fail-closed*) | Valid cocok; 2 skenario negatif gagal tertutup | ✅ Lulus |
| 3 | **Rotasi Kunci Terjadwal (`ADMIN`):** `POST /api/v1/kripto/kunci/rotasi` | Kunci lama → `RETIRED_VERIFY_ONLY`, sertifikat lama tetap `200`, sertifikat baru pakai `kid` baru (`ACTIVE`) | Rotasi sukses tanpa memutus sertifikat lama | ✅ Lulus |
| 4 | **Penanganan Kompromi Kunci (Negatif Spesifik):** `POST /api/v1/kripto/kunci/kompromi` | Kunci lama → `COMPROMISED`, sertifikat lama ditolak `422` (`kunci_dikompromikan`), kunci pengganti `ACTIVE` langsung lolos `200` | Sertifikat terkompromi langsung ditolak `422`; pengganti `200` | ✅ Lulus |
| 5 | **RBAC Manajemen Kunci (Negatif Spesifik):** Tamu dan `PENGGUNA` memanggil `/rotasi` & `/kompromi` | Tamu → `401 Unauthorized`; `PENGGUNA` → `403 Forbidden` | Tamu `401`, `PENGGUNA` `403` | ✅ Lulus |
| 6 | **Kompromi `kid` Tidak Ada (Negatif Spesifik):** kirim `kid` tak terdaftar | `404 Not Found` (`application/problem+json`) | `404 Not Found` Problem Details | ✅ Lulus |

#### Keluaran Pengujian Otomatis (`npx vitest run tests/kripto --reporter=verbose`)
```text
 RUN  v5.1.2 D:/PEM WEB/Tubes/kosibu

 ✓ tests/kripto/tanda-tangan-kos.test.ts (7 tests)
 ✓ tests/kripto/manajemen-kunci.test.ts (6 tests)

 Test Files  2 passed (2)
      Tests  13 passed (13)
```

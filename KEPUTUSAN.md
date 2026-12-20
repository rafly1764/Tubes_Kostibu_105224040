# Keputusan Desain Kriptografi: Implementasi AEAD (Tugas 2)

## 1. Skenario Kebutuhan
Sistem manajemen Kosibu menyimpan data sensitif calon penyewa, seperti Nomor Induk Kependudukan (NIK) dan data kontak. Data ini tidak boleh bocor ke publik (butuh Kerahasiaan) dan tidak boleh diubah oleh peretas di *database* (butuh Integritas).

## 2. Pemilihan Mekanisme & Perbandingan (K1)
Mekanisme yang dipilih adalah enkripsi terautentikasi (AEAD) menggunakan **AES-256-GCM**.
Alasan dan perbandingannya dengan mekanisme lain yang ada di aplikasi ini:
*   **Enkripsi Terautentikasi (AEAD vs Enkripsi Biasa):** Enkripsi biasa (seperti AES-CBC) rentan terhadap modifikasi (*tampering*). AEAD (AES-GCM) mengatasi ini dengan menghasilkan *Ciphertext* sekaligus *Auth Tag*.
*   **AEAD vs Hash Biasa:** Hash murni (seperti SHA-256) berguna memverifikasi integritas satu arah, namun tidak untuk kerahasiaan karena data aslinya tidak bisa dikembalikan.
*   **AEAD vs Password Hashing:** Untuk kata sandi admin (yang belum dikerjakan di modul ini), kami akan menggunakan mekanisme khusus *Password Hashing* berbasis RAM yang lambat (Argon2/Bcrypt). AEAD tidak cocok untuk kata sandi karena prosesnya terlalu cepat (*brute-forceable*).

## 3. Dokumentasi Parameter & Kunci (K2 & K3)
*   **Panjang Kunci (Master Key):** 32 bytes (256 bits), dibangkitkan dengan CSPRNG (`crypto.randomBytes`) dan disimpan sebagai variabel environment di luar repositori (`.env`).
*   **Key Derivation (HKDF):** Untuk keamanan maksimal, *Master Key* tidak dipakai langsung. Kami menggunakan HKDF (*HMAC-based Extract-and-Expand Key Derivation Function*) untuk menurunkan kunci spesifik.
*   **IV (Initialization Vector) / Nonce:** 12 bytes yang unik (CSPRNG) untuk setiap operasi enkripsi.
*   **AAD (Additional Authenticated Data):** Parameter untuk melindungi konteks tambahan yang tidak dienkripsi tetapi diautentikasi.
*   **Tag:** *Auth Tag* 16 bytes untuk menjamin integritas teks.

## 4. Penanganan Masukan (Fail-Closed)
Setiap masukan teks ke fungsi kriptografi divalidasi terlebih dahulu (memastikan tipe datanya *string* dan tidak kosong). Jika terjadi galat dekripsi atau validasi, sistem mengadopsi prinsip gagal tertutup (*fail-closed*) dengan langsung melemparkan *error* tanpa membocorkan status sensitif ke pengguna akhir.

![Bukti Kriptografi](docs/praktikum/bukti-kriptografi.png)


---

# Keputusan Desain Kriptografi: Kunci Publik & Manajemen Kunci (Tugas 3 — v0.3)

## 1. Konteks & Kebutuhan Fitur
Pada Milestone 3 (`v0.3`), Kosibu menambahkan fitur **Sertifikat Keaslian Data Kos** agar calon penyewa dapat memverifikasi bahwa rincian kos yang dibagikan (nama, tipe, deskripsi, status ketersediaan) benar-benar diterbitkan oleh Kosibu dan belum dimodifikasi. Kebutuhan ini menuntut dua keputusan desain utama: (a) pemilihan algoritma tanda tangan digital kunci publik, dan (b) strategi penyimpanan serta manajemen siklus hidup kunci privat.

---

## 2. Keputusan A: Pemilihan Algoritma Tanda Tangan Digital

### Perbandingan Alternatif & Bukti Ukuran/Kinerja Lokal
Pengukuran dilakukan langsung menggunakan modul standar `node:crypto` pada Node.js `v24.21.0` (rata-rata 500 operasi penandatanganan & verifikasi terhadap payload JSON Kosibu):

| Kriteria | **Ed25519 (RFC 8032)** *(Dipilih)* | **ECDSA P-256 (FIPS 186-5)** | **RSA-PSS 2048 (RFC 8017)** |
| :--- | :--- | :--- | :--- |
| **Tingkat Keamanan Simetris** | ~128-bit (Curve25519) | ~128-bit (NIST P-256) | ~112-bit (butuh 3072-bit untuk 128-bit) |
| **Ukuran Kunci Publik (SPKI DER)** | **44 byte** | 91 byte | 294 byte (~6,7× lebih besar) |
| **Ukuran Tanda Tangan** | **64 byte** (tetap) | 71 byte (DER variabel) | 256 byte (4× lebih besar) |
| **Waktu Pembangkitan Kunci** | **0,81 ms** | 0,30 ms | 37,15 ms (~46× lebih lambat) |
| **Rata-rata Penandatanganan** | **0,0427 ms** | 0,0329 ms | 0,5753 ms (~13,5× lebih lambat) |
| **Rata-rata Verifikasi** | **0,1048 ms** | 0,0675 ms | 0,0453 ms |
| **Ketahanan *Nonce Bias*** | **Deterministik** (tidak butuh RNG saat *sign*) | Rentan: pengulangan *nonce* membocorkan kunci privat | Bergantung kualitas *salt* RNG |
| **Kompleksitas Parameter** | Minimal (1 kurva tetap, hash SHA-512 internal) | Harus menjaga kurva, format DER/IEEE P1363, dan RNG | Harus menjaga panjang modulus, padding PSS, salt length, hash |

### Pilihan dan Alasan
Dipilih **Ed25519 (RFC 8032)** karena:
1. **Bebas risiko fatal *nonce reuse*** yang sering terjadi pada ECDSA bila CSPRNG terganggu.
2. **Ukuran kunci publik (44 byte) dan tanda tangan (64 byte) paling ringkas**, ideal untuk disematkan pada sertifikat JSON dan dikirim melalui API REST `/api/v1/kos/{id}/sertifikat`.
3. **Pembangkitan kunci sangat cepat (0,81 ms)** sehingga mendukung rotasi kunci dan penggantian kunci darurat saat kompromi secara instan tanpa membebani server.

### Konsekuensi
- Payload harus diserialisasi secara kanonik (`buatPayloadKanonik`) sebelum ditandatangani.
- Sistem pihak ketiga lama yang hanya mendukung RSA/X.509 lawas tidak dapat memverifikasi secara langsung tanpa dukungan RFC 8032 (namun seluruh runtime modern seperti Node.js, OpenSSL 3, WebCrypto, Go, dan Python `cryptography` telah mendukung Ed25519).

### Pemicu Peninjauan Ulang (*Review Triggers*)
Keputusan ini wajib ditinjau ulang apabila: (1) terdapat kewajiban integrasi dengan PKI/CA eksternal yang hanya menerima ECDSA P-256/RSA, atau (2) transisi industri menuju tanda tangan *post-quantum* (seperti **ML-DSA / FIPS 204**) telah tersedia stabil di `node:crypto` dan diwajibkan kebijakan keamanan.

---

## 3. Keputusan B: Strategi Penyimpanan dan Manajemen Siklus Hidup Kunci

### Perbandingan Alternatif
| Kriteria | **Keystore Terbungkus AES-256-GCM + HKDF & Registri Berstatus** *(Dipilih)* | **Kunci Privat Tunggal Statis di `.env`** | **Cloud KMS / HSM Terkelola (AWS KMS / GCP KMS)** |
| :--- | :--- | :--- | :--- |
| **Perlindungan Kunci Privat saat Istirahat** | Tinggi: dibungkus AES-256-GCM + HKDF-SHA256 + AAD `kid` (melanjutkan Tugas 2) | Rendah: kunci privat mentah di variabel env | Sangat tinggi: kunci tidak pernah keluar dari HSM |
| **Rotasi *Zero-Downtime*** | **Mendukung** (`ACTIVE` → `RETIRED_VERIFY_ONLY`) | Tidak: mengganti env memutus seluruh sertifikat lama | Mendukung (versi kunci terkelola) |
| **Penanganan Kompromi Kunci** | **Instan** (`COMPROMISED` + auto-terbit kunci pengganti `ACTIVE`) | Manual, butuh *redeploy* & tidak membedakan `kid` | Sangat baik (API disable/destroy version) |
| **Biaya & Kemandirian Lokal** | Gratis, berjalan 100% lokal & dapat diuji deterministik di Vitest | Gratis, sederhana | Berbayar, butuh akun cloud & koneksi internet |

### Pilihan, Konsekuensi, dan Pemicu Peninjauan Ulang
- **Pilihan:** **Keystore terbungkus AES-256-GCM + HKDF-SHA256** dengan registri kunci publik berstatus (`ACTIVE`, `RETIRED_VERIFY_ONLY`, `COMPROMISED`) yang dikendalikan khusus peran `ADMIN` (`kripto:kelola-kunci`).
- **Bukti Uji Mendukung:** Seluruh **13 uji otomatis** pada [`tests/kripto/tanda-tangan-kos.test.ts`](tests/kripto/tanda-tangan-kos.test.ts) (7/7 lulus) dan [`tests/kripto/manajemen-kunci.test.ts`](tests/kripto/manajemen-kunci.test.ts) (6/6 lulus) membuktikan: (1) pembungkusan gagal tertutup bila `AAD`/`kid` atau rahasia diubah, (2) rotasi tetap meloloskan sertifikat lama, dan (3) pencabutan `COMPROMISED` langsung menolak sertifikat lama (`422 kunci_dikompromikan`) sekaligus menerbitkan kunci pengganti `ACTIVE`.
- **Konsekuensi:** Keamanan kunci privat tetap bergantung pada kerahasiaan `KOSIBU_KEY_WRAP_SECRET` di `.env.local` dan pembatasan akses sistem berkas `.lab/kosibu-keystore.enc.json` (`0600`, diabaikan `.gitignore`).
- **Pemicu Peninjauan Ulang:** Apabila Kosibu di-*deploy* secara multi-instans/multi-region atau membutuhkan sertifikasi kepatuhan **FIPS 140-3**, lapisan penyimpanan pada `lib/kripto/manajemen-kunci.ts` harus diganti dengan adapter KMS/HSM terkelola (sementara kontrak API `GET /sertifikat`, `POST /verifikasi`, dan `GET /kunci-publik` tetap stabil).

# Security Logging, Aturan Deteksi, dan Analisis Peringatan — Kosibu (`sec-0.3`, Bagian B1–B2)

Nama/NIM : Muhammad Rafly / 105224040  
Produk   : **Kosibu**  
Tag Rilis: `sec-0.3`

---

## 1. Arsitektur Log Keamanan Terpusat & Sinkronisasi Waktu

- **Format Log Terpusat ([`lib/log-keamanan.ts`](../lib/log-keamanan.ts)):** Setiap kejadian keamanan ditulis sebagai **satu baris JSON (`JSON.stringify`)** ke `stderr` server sekaligus diarsipkan ke aliran log terpusat `.lab/security-events.jsonl` (siap diteruskan ke SIEM/Loki/ELK di produksi).
- **Sinkronisasi Waktu:** Seluruh entri log memakai stempel waktu **ISO 8601 UTC** (`new Date().toISOString()`, akhiran `Z`) sehingga korelasi lintas komponen selalu konsisten tanpa ambiguitas zona waktu. Pada lingkungan server produksi Ubuntu 24.04 LTS, sinkronisasi waktu dijaga oleh `systemd-timesyncd`/`chrony` (catatan pengujian lokal Windows: layanan `W32Time` pada laptop pengujian belum berjalan sehingga aktivasi NTP wajib masuk *checklist* server produksi).
- **Privasi Log:** Alamat email disamarkan (`samarkanEmail`: `budi@contoh.test` → `b***@contoh.test`), dan kata sandi, token sesi, cookie, serta kunci privat dilarang masuk log.

---

## 2. Empat Aturan Deteksi Serangan ([`lib/deteksi-insiden.ts`](../lib/deteksi-insiden.ts))

| ID Aturan | Nama Peringatan | Severity | Kondisi Pemicu (Sesudah Tuning) | Titik Sumber Log |
| :--- | :--- | :---: | :--- | :--- |
| **RULE-01** | `BRUTE_FORCE_LOGIN` | **HIGH** | ≥ **5** kejadian `login_gagal` untuk email tersamar yang sama dalam jendela **60 detik** | `lib/auth.ts` (`hooks.after` `/sign-in/email`) |
| **RULE-02** | `IDOR_PROBING` | **HIGH** | ≥ **2** kejadian `akses_ditolak` oleh `userId` yang sama dalam jendela **300 detik** | `app/api/v1/kos/[id]/route.ts` (`PATCH`/`DELETE`) |
| **RULE-03** | `CRYPTO_TAMPER_ATTEMPT` / `CRYPTO_KEY_COMPROMISE` | **CRITICAL** | ≥ **2** `verifikasi_sertifikat_gagal` dalam 300 detik **atau** ≥ **1** `kunci_dikompromikan` | `lib/kripto/tanda-tangan.ts` & `lib/kripto/manajemen-kunci.ts` |
| **RULE-04** | `SQLI_PROBE_DETECTED` | **HIGH** | ≥ **1** `serangan_injeksi_terdeteksi` yang cocok pola sintaks SQL ketat (`POLA_SQLI_KETAT`) | `app/api/v1/kos/route.ts` (`GET /api/v1/kos?q=`) |

Seluruh empat skenario dapat dipicu ulang kapan saja saat demonstrasi menggunakan:
```bash
npx vitest run tests/keamanan/deteksi-insiden.test.ts --reporter=verbose
node scripts/sec-simulasi-deteksi-dan-insiden.mjs
```

---

## 3. Pemilahan True Positive vs False Positive dan Penyetelan (Tuning) Aturan

Berdasarkan bukti log pada [`bukti-sec03/alerts-tuning.txt`](bukti-sec03/alerts-tuning.txt) dan pengujian otomatis [`tests/keamanan/deteksi-insiden.test.ts`](../tests/keamanan/deteksi-insiden.test.ts):

### a. Tabel Klasifikasi Peringatan Berbasis Bukti Log
| Kasus Uji | Bukti Log JSON | Klasifikasi | Alasan Analisis |
| :--- | :--- | :---: | :--- |
| 6× gagal login ke `b***@contoh.test` dalam < 1 detik | `6× {"jenis":"login_gagal","email":"b***@contoh.test","rute":"/sign-in/email"}` | **True Positive (TP)** | Pola otomatis cepat yang melampaui ambang `rateLimit` (5/60 detik) → serangan *brute-force*. |
| Budi (`u-budi`) gagal mengubah `kosId: 42` & menghapus `kosId: 43` | `2× {"jenis":"akses_ditolak","userId":"u-budi","kosId":42..43}` | **True Positive (TP)** | Akses berulang terhadap objek milik pengguna lain → *IDOR probing*. |
| 2× verifikasi sertifikat Ed25519 gagal (`tanda_tangan_tidak_sah`, `fingerprint_tidak_cocok`) | `2× {"jenis":"verifikasi_sertifikat_gagal","kosId":42}` | **True Positive (TP)** | Upaya pemalsuan payload/kunci publik sertifikat kos. |
| Pencarian `q=%' OR 1=1 -- ` pada `GET /api/v1/kos` | `{"jenis":"serangan_injeksi_terdeteksi","cuplikan":"%' OR 1=1 -- "}` | **True Positive (TP)** | Payload tautologi SQL eksplisit (eksekusi ditahan Prisma, percobaan tetap terdeteksi). |
| Ani (`a***@contoh.test`) salah ketik sandi 2× | `2× {"jenis":"login_gagal","email":"a***@contoh.test"}` | **False Positive (FP)** *(sebelum tuning)* | Perilaku manusia normal (typo/Caps Lock), bukan serangan otomatis. |
| Ani menerima 1× `404` saat klik ganda hapus kos | `1× {"jenis":"akses_ditolak","userId":"u-ani","kosId":999}` | **False Positive (FP)** *(sebelum tuning)* | Kejadian tunggal wajar akibat klik ganda / tab lama. |
| Pengunjung mencari `"Kos Bu' Ani"` dan `"Kos 24-Jam"` | `cuplikan: "Kos Bu' Ani"`, `"Kos 24-Jam"` | **False Positive (FP)** *(sebelum tuning)* | Nama kos wajar yang mengandung apostrof `'` dan tanda hubung `-`. |

### b. Perubahan Aturan (*Tuning*) dan Hasilnya
| Aturan | Sebelum Tuning (`KONFIGURASI_SEBELUM_TUNING`) | Sesudah Tuning (`KONFIGURASI_SESUDAH_TUNING`) | Dampak Terukur |
| :--- | :--- | :--- | :--- |
| **RULE-01** | `ambangBruteForce: 2` | `ambangBruteForce: 5` (selaras `rateLimit` Better Auth 5/60s) | Salah ketik 2× tidak lagi memicu alert (FP turun 1 → 0); 6× brute-force tetap TP. |
| **RULE-02** | `ambangIdor: 1` | `ambangIdor: 2` dalam 300 detik | Klik ganda 1× `404` tidak memicu alert (FP turun 1 → 0); probing ≥ 2× tetap TP. |
| **RULE-04** | Regex naif `/['";-]/` | Regex ketat kombinasi sintaks SQL (`--\s`, `'\s*or\s+\d=\d`, `union select`, `;\s*drop`) | Pencarian `"Kos Bu' Ani"` & `"Kos 24-Jam"` 0 alert (FP turun 1 → 0); `%' OR 1=1 -- ` tetap TP. |

**Ringkasan Hasil (`bukti-sec03/alerts-tuning.txt`):**
- **True Positive (4 skenario serangan):** **4/4 terdeteksi (100%)**.
- **False Positive (3 skenario lalu lintas normal):** **3 FP sebelum tuning → 0 FP sesudah tuning (100% tereliminasi)**.

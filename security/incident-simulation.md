# Laporan Simulasi Insiden dan Evaluasi Pascainsiden — Kosibu (`sec-0.3`, Bagian B4)

Nama/NIM : Muhammad Rafly / 105224040  
Produk   : **Kosibu**  
Tag Rilis: `sec-0.3`  
Bukti Log: [`bukti-sec03/incident-simulation-log.txt`](bukti-sec03/incident-simulation-log.txt)

---

## 1. Skenario Simulasi Insiden
- **Judul Skenario:** Serangan Gabungan *Brute-Force Login* + *IDOR Probing* + Indikasi Pemalsuan/Kompromi Sertifikat Ed25519 (Severity **P1**).
- **Lingkungan Uji:** Lingkungan lokal Kosibu (PostgreSQL 18 database `produk`, pemulihan terisolasi pada `produk_restore_test`, data & akun sintetis `@contoh.test`, dieksekusi melalui `node scripts/sec-simulasi-deteksi-dan-insiden.mjs`).
- **Tujuan:** Menguji kesiapan seluruh fase playbook ([`ir-playbook.md`](ir-playbook.md)) dari deteksi hingga pemulihan serta mengukur ketercapaian target **RTO (≤ 15 menit)** dan **RPO (≤ 24 jam / 0 baris hilang)**.

---

## 2. Kronologi Simulasi Terukur (UTC ISO 8601)

Merujuk keluaran eksekusi nyata pada [`bukti-sec03/incident-simulation-log.txt`](bukti-sec03/incident-simulation-log.txt):

| Waktu Relatif | Stempel Waktu (UTC) | Fase & Decision Point | Peran | Aksi yang Dilaksanakan & Hasil |
| :--- | :--- | :--- | :--- | :--- |
| `T+0.000s` | `2026-12-20T14:32:39.304Z` | **DETEKSI** | Security Analyst | Aliran log terpusat `.lab/security-events-simulasi.jsonl` memicu `RULE-01` (`BRUTE_FORCE_LOGIN`, 6 kejadian), `RULE-02` (`IDOR_PROBING`, 2 kejadian), dan `RULE-03` (`CRYPTO_TAMPER_ATTEMPT`, `CRITICAL`). |
| `T+0.000s` | `2026-12-20T14:32:39.304Z` | **TRIAGE (DP-1)** | Security Analyst & IC | Bukti log JSONL diverifikasi sebagai **100% True Positive** (bukan lalu lintas normal). IC menetapkan eskalasi **Severity P1**. |
| `T+0.000s` | `2026-12-20T14:32:39.304Z` | **CONTAINMENT (DP-2)** | Backend & DB Engineer | Rate limit Better Auth (`429`) memblokir percobaan login lanjutan; kontrol IDOR (`404`) melindungi data Ani; prosedur pencabutan kompromi kunci Ed25519 (`COMPROMISED`) menolak sertifikat lama (`422`) dan menerbitkan kunci pengganti `ACTIVE`. |
| `T+2.205s` | `2026-12-20T14:32:41.509Z` | **RECOVERY (DP-3)** | Backend & DB Engineer | Uji pemulihan backup terenkripsi AES-256-GCM PostgreSQL 18 (`scripts/sec-backup-restore.mjs`) ke `produk_restore_test` selesai dalam **2,204 detik**; checksum SHA-256 cocok dan 5/5 tabel (`Kos`: 14, `Ulasan`: 4, `user`: 6, `session`: 10, `account`: 6) pulih **100% tanpa kehilangan baris**. |
| `T+6.573s` | `2026-12-20T14:32:45.877Z` | **VERIFIKASI (DP-4)** | Security Analyst & IC | Uji regresi otomatis (`tests/keamanan/deteksi-insiden.test.ts` + `tests/kripto/manajemen-kunci.test.ts`) lulus **100% (12/12 uji)** dalam **4,368 detik**. IC menyatakan insiden selesai. |

---

## 3. Evaluasi Ketercapaian RTO dan RPO

| Metrik | Target Playbook | Hasil Aktual Simulasi | Selisih / Margin | Status |
| :--- | :--- | :--- | :--- | :---: |
| **RTO** *(Deteksi → Pemulihan & Verifikasi Lulus)* | ≤ **900 detik** (15 menit) | **6,573 detik** *(pemulihan DB: 2,204 detik; verifikasi: 4,368 detik)* | 893,4 detik lebih cepat dari batas maksimum | ✅ **TERCAPAI** |
| **RPO** *(Kehilangan Data terhadap Titik Backup)* | ≤ **24 jam** / **0 baris hilang** | **0 baris hilang** pada seluruh 5 tabel PostgreSQL | 100% integritas terjaga | ✅ **TERCAPAI** |

*Catatan Realistis:* Nilai RTO 6,573 detik diperoleh pada ukuran basis data lokal sintetis (`17 KB`) dengan skrip terotomasi. Pada lingkungan produksi dengan ukuran basis data ratusan megabyte dan keterlibatan komunikasi manusia, margin waktu ~14 menit tetap memberikan ruang aman yang memadai bagi tim operasional.

---

## 4. Evaluasi Pascainsiden & Perbaikan Konkret

Dari hasil simulasi dan analisis log, dirumuskan **4 tindakan perbaikan konkret**:

| No | Temuan Selama Simulasi | Perbaikan Konkret | Status / Target |
| :-: | :--- | :--- | :--- |
| 1 | Aturan deteksi awal terlalu sensitif sehingga salah ketik 2×, klik 404 tunggal, dan pencarian `"Kos Bu' Ani"` / `"Kos 24-Jam"` memicu **3 False Positive**. | **Diterapkan langsung pada `sec-0.3`:** Menyetel `KONFIGURASI_SESUDAH_TUNING` di [`lib/deteksi-insiden.ts`](../lib/deteksi-insiden.ts) (`ambangBruteForce: 5`, `ambangIdor: 2`, `POLA_SQLI_KETAT`) → FP turun dari **3 menjadi 0** (terbukti di [`deteksi-insiden.test.ts`](../tests/keamanan/deteksi-insiden.test.ts)). | ✅ **Selesai (`sec-0.3`)** |
| 2 | Layanan sinkronisasi waktu `W32Time` pada laptop Windows lokal belum aktif saat uji, dan PostgreSQL lokal masih mendengarkan pada `192.168.56.1:5432`. | Menambahkan *checklist* pra-deploy: memastikan `chrony`/`systemd-timesyncd` aktif di server Ubuntu 24.04 LTS dan menyetel `listen_addresses = 'localhost'` pada PostgreSQL dev lokal (serta isolasi `backend_net internal: true` di produksi). | 📋 **Target Final Project (Pekan 14)** |
| 3 | Berkas log terpusat `.lab/security-events.jsonl` dan backup `.lab/backup/*.enc` masih tersimpan di host yang sama. | Mengintegrasikan *log shipper* (Promtail/Vector ke SIEM) serta jadwal cron backup harian ke *object storage* terpisah (*off-site*) dengan uji pemulihan mingguan otomatis. | 📋 **Target Final Project (Pekan 14–15)** |
| 4 | Penyimpanan *rate limit* Better Auth bawaan memakai memori proses tunggal (hilang saat restart saat insiden). | Mengganti *storage* `rateLimit` ke tabel basis data/Redis agar blokir `429` tetap persisten meskipun server di-restart saat proses penahanan insiden. | 📋 **Target Final Project (Pekan 15)** |

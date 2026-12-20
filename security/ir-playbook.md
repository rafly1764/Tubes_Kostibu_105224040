# Playbook Incident Response — Kosibu (`sec-0.3`, Bagian B3)

Nama/NIM : Muhammad Rafly / 105224040  
Produk   : **Kosibu**  
Tag Rilis: `sec-0.3`

---

## 1. Tujuan dan Target Layanan (RTO & RPO)

Playbook ini menjadi panduan operasional respons insiden keamanan pada sistem Kosibu (Next.js 16 + Better Auth + PostgreSQL 18 + Kriptografi Ed25519).

| Target | Nilai Target | Cakupan |
| :--- | :--- | :--- |
| **RTO (*Recovery Time Objective*)** | **≤ 15 menit (900 detik)** | Waktu maksimum dari deklarasi insiden P1/P2 hingga penahanan selesai, kunci/sesi terkompromi dicabut, layanan web & API pulih, dan verifikasi kesehatan lulus. |
| **RPO (*Recovery Point Objective*)** | **≤ 24 jam** *(backup harian)* / **0 transaksi hilang** *(insiden non-destruktif)* | Batas maksimum kehilangan data bila terjadi korupsi/penghapusan basis data `produk`. |

---

## 2. Peran dan Tanggung Jawab

| Peran | Tanggung Jawab Utama |
| :--- | :--- |
| **Incident Commander (IC)** | Memimpin koordinasi, menetapkan tingkat *severity* (P1/P2/P3), mengambil keputusan pada setiap *Decision Point*, dan menyetujui pemulihan layanan ke publik. |
| **Security Analyst / Detection Lead** | Memantau log terpusat (`.lab/security-events.jsonl` / SIEM), memilah *True Positive* vs *False Positive*, mengumpulkan bukti forensik berstempel waktu UTC, dan menyetel aturan deteksi pascainsiden. |
| **Backend & DB Engineer** | Melaksanakan penahanan teknis: mencabut sesi di tabel `session`, memanggil `POST /api/v1/kripto/kunci/kompromi`, merotasi secret `.env.local`, menjalankan `scripts/sec-backup-restore.mjs`, serta menjalankan uji regresi. |
| **Owner / User Liaison** | Mengomunikasikan status pemeliharaan/pemulihan ke pemilik kos & penyewa tanpa membocorkan detail teknis celah keamanan sebelum ditambal. |

---

## 3. Matriks Severity & Decision Points

| Severity | Kriteria Insiden | SLA Respons Awal |
| :-: | :--- | :--- |
| **P1 (Kritis)** | Kompromi kunci privat Ed25519 (`RULE-03`), kompromi akun `ADMIN`, kebocoran data DB/secrets, atau korupsi data `produk`. | Segera (< 5 menit) |
| **P2 (Tinggi)** | *Brute-force* login masif (`RULE-01`), *IDOR probing* berulang (`RULE-02`), atau *SQLi probing* terarah (`RULE-04`). | < 15 menit |
| **P3 (Sedang/Rendah)** | Peringatan tunggal terisolasi, *false positive* kandidat tuning, atau temuan dependensi non-kritikal. | < 24 jam |

### Titik Keputusan (*Decision Points*)
- **DP-1 (Validasi Peringatan — Fase Triage):** Apakah bukti log JSONL menunjukkan **True Positive**?
  - *Tidak (False Positive):* Dokumentasikan bukti, catat usulan tuning di `lib/deteksi-insiden.ts`, tutup tiket.
  - *Ya (True Positive):* Tentukan severity (P1/P2) dan lanjut ke Penahanan.
- **DP-2 (Keputusan Pencabutan Kunci & Sesi — Fase Containment):** Apakah ada indikasi kebocoran akun atau kunci penanda tangan Ed25519?
  - *Ya (P1):* Segera cabut kunci via `POST /api/v1/kripto/kunci/kompromi` (otomatis `COMPROMISED` + terbit kunci `ACTIVE` baru) dan hapus baris sesi terkait pada tabel `session` PostgreSQL.
  - *Tidak (P2):* Pastikan `rateLimit` (`429`) dan kontrol akses (`404`/`403`) menahan serangan; blokir IP sumber pada reverse proxy/UFW bila berkelanjutan.
- **DP-3 (Keputusan Pemulihan Basis Data — Fase Recovery):** Apakah terdapat modifikasi/penghapusan data tidak sah pada tabel `Kos`, `Ulasan`, atau `user`?
  - *Ya:* Laksanakan pemulihan dari backup terenkripsi AES-256-GCM terbaru (`scripts/sec-backup-restore.mjs`) ke database *staging* terlebih dahulu, verifikasi checksum SHA-256 & jumlah baris, lalu *cutover*.
  - *Tidak:* Pertahankan database live dan lanjutkan verifikasi integritas sertifikat baru.
- **DP-4 (Keputusan Pembukaan Layanan Penuh — Fase Verifikasi):** Apakah seluruh uji regresi (`npx vitest run`, `scripts/cek-header.mjs`, `scripts/sec-cek-jaringan-tls.mjs`) lulus 100%?
  - *Ya:* IC menyatakan insiden selesai dan membuka layanan normal.
  - *Tidak:* Pertahankan mode penahanan dan perbaiki akar masalah sebelum membuka layanan.

---

## 4. Prosedur Operasional 6 Fase (PICERL)

1. **Preparation:** Menjaga `.env.local` & keystore terbungkus di luar Git, menjalankan backup harian terenkripsi AES-256-GCM, menjaga uji otomatis Vitest (56 uji) selalu hijau, dan mengaktifkan log JSONL tersinkron UTC.
2. **Detection & Triage:** Evaluasi log terpusat dengan `lib/deteksi-insiden.ts` (`RULE-01` s.d. `RULE-04`), korelasi berdasarkan `waktu` (UTC), `aktor`/`userId`, dan `rute`, lalu putuskan di **DP-1**.
3. **Containment (Penahanan):**
   - *Jaringan:* Verifikasi aturan UFW (`deploy/firewall-ufw.sh`) dan blokir IP agresif pada reverse proxy `nginx-tls`.
   - *Autentikasi:* Pastikan rate limit `/sign-in/email` (`429`) aktif; cabut sesi aktif akun terdampak di tabel `session`.
   - *Kriptografi:* Eksekusi `POST /api/v1/kripto/kunci/kompromi` (via `/dasbor` ADMIN) agar seluruh sertifikat dari kunci terkompromi langsung ditolak `422` (`kunci_dikompromikan`).
4. **Eradication (Pemberantasan):** Tambal celah kode bila ada, rotasi `BETTER_AUTH_SECRET` dan `KOSIBU_KEY_WRAP_SECRET` bila diduga terekspos, jalankan `node scripts/sec-scan-secrets.mjs` dan `npm audit --omit=dev --audit-level=high`.
5. **Recovery (Pemulihan):** Bila data terdampak (**DP-3**), jalankan pemulihan backup terenkripsi PostgreSQL (`scripts/sec-backup-restore.mjs`), verifikasi checksum SHA-256 dan jumlah baris seluruh tabel, lalu terbitkan ulang sertifikat Ed25519 menggunakan kunci `ACTIVE` pengganti. Verifikasi kesehatan akhir (**DP-4**).
6. **Post-Incident Review:** Lakukan evaluasi dalam ≤ 48 jam: hitung RTO & RPO aktual vs target, catat *lesson learned*, perbarui aturan deteksi (*tuning*), dan catat tindakan pencegahan konkret pada [`incident-simulation.md`](incident-simulation.md).

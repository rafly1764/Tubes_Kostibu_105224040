# Laporan Keamanan Jaringan, TLS, Secrets, dan Perlindungan Data — Kosibu (`sec-0.3`, Bagian A)

Nama/NIM   : Muhammad Rafly / 105224040  
Produk     : **Kosibu**  
Tag Rilis  : `sec-0.3`

---

## 1. Firewall dan Segmentasi Jaringan

Arsitektur jaringan Kosibu memisahkan zona masuk publik dari layanan aplikasi dan basis data internal menggunakan tiga lapis kontrol:
1. **Segmentasi Docker (`deploy/docker-compose.secure.yml`):**
   - `frontend_net`: menghubungkan `nginx-tls` (satu-satunya layanan yang mempublikasikan port `80:80` dan `443:443`) ke `kosibu-app` (`expose: 3000`, **tidak di-publish ke host**).
   - `backend_net` (`internal: true`): menghubungkan `kosibu-app` ke `postgres` (`expose: 5432`, **tidak di-publish ke host** dan terputus dari akses internet langsung).
2. **Firewall Host (`deploy/firewall-ufw.sh`):**
   - Menerapkan kebijakan `ufw default deny incoming`, hanya membuka `22/tcp` (`ufw limit`), `80/tcp` (redirect HTTPS), dan `443/tcp` (HTTPS TLS 1.2/1.3).
   - Secara eksplisit menolak akses eksternal ke `3000/tcp` (Next.js) dan `5432/tcp` (PostgreSQL).
3. **Verifikasi Segmentasi & Port (`scripts/sec-cek-jaringan-tls.mjs` → [`bukti-sec03/segmentasi-port-audit.txt`](bukti-sec03/segmentasi-port-audit.txt)):**
   - Validasi konfigurasi `docker-compose.secure.yml` & `firewall-ufw.sh`: seluruh 3 pemeriksaan berstatus **`OK`** (port `3000` & `5432` tidak dipublikasikan, `backend_net` `internal: true`, UFW *default deny*).
   - Pemindaian port pada interface non-loopback laptop lokal (`192.168.56.1`): port `3000` dan `8443` berstatus `FILTERED/TIMEOUT` (tidak terekspos), sedangkan PostgreSQL Windows lokal terdeteksi `OPEN` pada `192.168.56.1:5432` (temuan jujur lingkungan dev lokal yang dicatat sebagai risiko residual pada [`risk-register.md`](risk-register.md) dengan rekomendasi `listen_addresses = 'localhost'`).

---

## 2. Konfigurasi TLS Tanpa Protokol Usang

Reverse proxy TLS dikonfigurasi pada [`deploy/nginx/kosibu.conf`](../deploy/nginx/kosibu.conf) dan diverifikasi secara nyata menggunakan `openssl s_client` terhadap profil TLS identik (`minVersion: "TLSv1.2"`, `maxVersion: "TLSv1.3"`, cipher AEAD kuat, HSTS) melalui `node scripts/sec-cek-jaringan-tls.mjs`.

**Bukti Verifikasi ([`bukti-sec03/tls-audit.txt`](bukti-sec03/tls-audit.txt)):**
```text
[DITOLAK ] TLS 1.0 (Usang) -> no protocols available
[DITOLAK ] TLS 1.1 (Usang) -> no protocols available
[DITERIMA] TLS 1.2 (Modern) -> CONNECTION ESTABLISHED | Protocol version: TLSv1.2 | Ciphersuite: ECDHE-ECDSA-AES256-GCM-SHA384
[DITERIMA] TLS 1.3 (Modern) -> CONNECTION ESTABLISHED | Protocol version: TLSv1.3 | Ciphersuite: TLS_AES_256_GCM_SHA384

Kesimpulan: TLS 1.0/1.1 ditolak (LULUS), TLS 1.2/1.3 aktif (LULUS).
```

---

## 3. Audit Secrets pada Riwayat Git Penuh

Pemindaian menyeluruh atas seluruh **33 commit** di semua branch (`git rev-list --all`) dilakukan dengan [`scripts/sec-scan-secrets.mjs`](../scripts/sec-scan-secrets.mjs) (setara Gitleaks: memeriksa Private Key PEM, GitHub PAT, Google API Key, AWS Key, Stripe/OpenAI Key, `DATABASE_URL` berkredensial nyata, `BETTER_AUTH_SECRET`, serta riwayat berkas `.env`, `.env.local`, `.env.test`, `.lab/`).

**Bukti Verifikasi ([`bukti-sec03/secrets-scan.txt`](bukti-sec03/secrets-scan.txt)):**
- `Total commit dipindai`: **33**
- `Berkas .env terlacak`: hanya `.env.example` (kosong tanpa rahasia)
- `Riwayat .env/.lab Git`: **kosong (0 commit)**
- `Total temuan secrets`: **0 (BERSIH)**

---

## 4. Klasifikasi Data, Backup Terenkripsi, dan Uji Pemulihan Terukur

Klasifikasi data lengkap 4 kelas (`Publik`, `Internal`, `Rahasia`, `Sangat Rahasia`) terdokumentasi pada [`security/asset-inventory.md`](asset-inventory.md).

Uji backup & pemulihan dilakukan secara nyata terhadap **PostgreSQL 18** lokal menggunakan [`scripts/sec-backup-restore.mjs`](../scripts/sec-backup-restore.mjs) tanpa memodifikasi database utama `produk`:
1. Menjalankan `pg_dump` atas database `produk` (`17.152 byte`).
2. Mengenkripsi berkas backup *at-rest* memakai **AES-256-GCM + HKDF-SHA256** (`AAD=kosibu-backup:produk`) dan segera menghapus salinan SQL polos.
3. Membuat database uji terpisah `produk_restore_test`, mendekripsi backup, memverifikasi **SHA-256** (`5c47794f2622716e75eb86c243eb46f3e9407a20856d6ababd1b956ac5d3fca2` — **COCOK**), memulihkan data via `psql`, membandingkan jumlah baris 5 tabel, lalu membersihkan `produk_restore_test`.

**Bukti Terukur ([`bukti-sec03/backup-restore-test.txt`](bukti-sec03/backup-restore-test.txt)):**
| Metrik | Hasil Pengukuran | Target Playbook | Status |
| :--- | :--- | :--- | :---: |
| Durasi `pg_dump` | **0,704 detik** (704 ms) | — | ✅ |
| Durasi Enkripsi AES-256-GCM | **0,002 detik** (2 ms) | — | ✅ |
| **Durasi Pemulihan Penuh (RTO Aktual)** | **1,956 detik** (1.956 ms) | ≤ 900 detik (15 menit) | ✅ Tercapai |
| Verifikasi Integritas 5 Tabel (`Kos`: 14, `Ulasan`: 4, `user`: 6, `session`: 10, `account`: 6) | **100% cocok (RPO = 0 baris hilang)** | RPO ≤ 24 jam | ✅ Tercapai |

---

## 5. Analisis Risiko Prioritas (Sebelum vs Sesudah)

Analisis lengkap perubahan tingkat risiko (risiko yang turun, risiko yang tersisa, dan alasan teknisnya) tersedia pada **[`security/risk-register.md`](risk-register.md)** bagian *Progress Milestone 3 (`sec-0.3`)*.

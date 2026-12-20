import type { RekamanLogKeamanan } from "@/lib/log-keamanan";

export type TingkatPeringatan = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface PeringatanKeamanan {
  idAturan: "RULE-01" | "RULE-02" | "RULE-03" | "RULE-04";
  nama: string;
  tingkat: TingkatPeringatan;
  waktuPemicu: string;
  aktor: string;
  jumlahKejadian: number;
  ringkasan: string;
  buktiLog: RekamanLogKeamanan[];
}

export interface KonfigurasiAturanDeteksi {
  /** Ambang batas gagal login dalam 60 detik (sebelum tuning: 2, sesudah tuning: 5) */
  ambangBruteForce: number;
  /** Ambang batas akses ditolak dalam 300 detik (sebelum tuning: 1, sesudah tuning: 2) */
  ambangIdor: number;
  /** Ambang batas gagal verifikasi sertifikat dalam 300 detik */
  ambangTamperKripto: number;
  /** Mode deteksi SQLi: "naif" (memicu FP pada apostrof/strip wajar) vs "ketat" (sesudah tuning) */
  modeDeteksiSqli: "naif" | "ketat";
}

export const KONFIGURASI_SEBELUM_TUNING: KonfigurasiAturanDeteksi = {
  ambangBruteForce: 2,
  ambangIdor: 1,
  ambangTamperKripto: 1,
  modeDeteksiSqli: "naif",
};

export const KONFIGURASI_SESUDAH_TUNING: KonfigurasiAturanDeteksi = {
  ambangBruteForce: 5,
  ambangIdor: 2,
  ambangTamperKripto: 2,
  modeDeteksiSqli: "ketat",
};

const POLA_SQLI_NAIF = /['";-]/;
const POLA_SQLI_KETAT =
  /(--\s|\/\*|\*\/|;\s*(drop|delete|insert|update|select)\b|'\s*(or|and)\s+\d+\s*=\s*\d+|\bunion\s+(all\s+)?select\b)/i;

/**
 * Mendeteksi indikasi payload SQL Injection pada parameter pencarian.
 * Mode "ketat" (sesudah tuning) menghindari False Positive pada nama kos wajar
 * seperti "Kos Bu' Ani" atau "Kos 24-Jam".
 */
export function terindikasiSqlInjection(
  kueri: string,
  mode: "naif" | "ketat" = "ketat",
): boolean {
  if (!kueri) return false;
  return mode === "naif"
    ? POLA_SQLI_NAIF.test(kueri)
    : POLA_SQLI_KETAT.test(kueri);
}

/**
 * Mengevaluasi kumpulan log keamanan terpusat (JSONL) terhadap 4 aturan deteksi:
 * - RULE-01: Brute-Force Login (login_gagal >= ambang dalam 60 detik)
 * - RULE-02: IDOR Probing (akses_ditolak >= ambang dalam 300 detik)
 * - RULE-03: Kompromi Kunci / Tampering Sertifikat Ed25519
 * - RULE-04: Indikasi Serangan SQL Injection pada parameter pencarian
 */
export function evaluasiAturanDeteksi(
  daftarLog: RekamanLogKeamanan[],
  konfig: KonfigurasiAturanDeteksi = KONFIGURASI_SESUDAH_TUNING,
): PeringatanKeamanan[] {
  const peringatan: PeringatanKeamanan[] = [];
  const urut = [...daftarLog].sort(
    (a, b) => Date.parse(a.waktu) - Date.parse(b.waktu),
  );

  // RULE-01: Brute-force login per email tersamar dalam jendela 60 detik
  const perEmail = new Map<string, RekamanLogKeamanan[]>();
  for (const log of urut) {
    if (log.jenis !== "login_gagal") continue;
    const kunci = String(log.email ?? "tidak-diketahui");
    const bucket = perEmail.get(kunci) ?? [];
    bucket.push(log);
    perEmail.set(kunci, bucket);
  }
  for (const [email, logs] of perEmail.entries()) {
    const tAkhir = Date.parse(logs[logs.length - 1].waktu);
    const dalamJendela = logs.filter((l) => tAkhir - Date.parse(l.waktu) <= 60_000);
    if (dalamJendela.length >= konfig.ambangBruteForce) {
      peringatan.push({
        idAturan: "RULE-01",
        nama: "BRUTE_FORCE_LOGIN",
        tingkat: "HIGH",
        waktuPemicu: dalamJendela[dalamJendela.length - 1].waktu,
        aktor: email,
        jumlahKejadian: dalamJendela.length,
        ringkasan: `Terdeteksi ${dalamJendela.length} percobaan login gagal dalam 60 detik untuk akun ${email}.`,
        buktiLog: dalamJendela,
      });
    }
  }

  // RULE-02: IDOR Probing per userId dalam jendela 300 detik
  const perUser = new Map<string, RekamanLogKeamanan[]>();
  for (const log of urut) {
    if (log.jenis !== "akses_ditolak") continue;
    const kunci = String(log.userId ?? "anonim");
    const bucket = perUser.get(kunci) ?? [];
    bucket.push(log);
    perUser.set(kunci, bucket);
  }
  for (const [userId, logs] of perUser.entries()) {
    const tAkhir = Date.parse(logs[logs.length - 1].waktu);
    const dalamJendela = logs.filter((l) => tAkhir - Date.parse(l.waktu) <= 300_000);
    if (dalamJendela.length >= konfig.ambangIdor) {
      peringatan.push({
        idAturan: "RULE-02",
        nama: "IDOR_PROBING",
        tingkat: "HIGH",
        waktuPemicu: dalamJendela[dalamJendela.length - 1].waktu,
        aktor: userId,
        jumlahKejadian: dalamJendela.length,
        ringkasan: `Pengguna ${userId} memicu ${dalamJendela.length} penolakan akses lintas-pemilik dalam 5 menit.`,
        buktiLog: dalamJendela,
      });
    }
  }

  // RULE-03: Kompromi kunci (langsung CRITICAL) atau tampering sertifikat berulang
  const logKompromi = urut.filter((l) => l.jenis === "kunci_dikompromikan");
  if (logKompromi.length > 0) {
    const terakhir = logKompromi[logKompromi.length - 1];
    peringatan.push({
      idAturan: "RULE-03",
      nama: "CRYPTO_KEY_COMPROMISE",
      tingkat: "CRITICAL",
      waktuPemicu: terakhir.waktu,
      aktor: String(terakhir.aktorId ?? "admin"),
      jumlahKejadian: logKompromi.length,
      ringkasan: `Kunci Ed25519 '${terakhir.kidTerkompromi}' dicabut sebagai COMPROMISED dan diganti oleh '${terakhir.kidPengganti}'.`,
      buktiLog: logKompromi,
    });
  }
  const logTamper = urut.filter(
    (l) => l.jenis === "verifikasi_sertifikat_gagal",
  );
  if (logTamper.length >= konfig.ambangTamperKripto) {
    const terakhir = logTamper[logTamper.length - 1];
    peringatan.push({
      idAturan: "RULE-03",
      nama: "CRYPTO_TAMPER_ATTEMPT",
      tingkat: "CRITICAL",
      waktuPemicu: terakhir.waktu,
      aktor: `kos:${terakhir.kosId ?? "?"}`,
      jumlahKejadian: logTamper.length,
      ringkasan: `Terdeteksi ${logTamper.length} kegagalan verifikasi sertifikat Ed25519 (${terakhir.alasan}).`,
      buktiLog: logTamper,
    });
  }

  // RULE-04: Indikasi serangan SQL Injection pada pencarian
  const logSqli = urut.filter((l) => {
    if (l.jenis !== "serangan_injeksi_terdeteksi") return false;
    return terindikasiSqlInjection(
      String(l.cuplikan ?? ""),
      konfig.modeDeteksiSqli,
    );
  });
  if (logSqli.length > 0) {
    const terakhir = logSqli[logSqli.length - 1];
    peringatan.push({
      idAturan: "RULE-04",
      nama: "SQLI_PROBE_DETECTED",
      tingkat: "HIGH",
      waktuPemicu: terakhir.waktu,
      aktor: String(terakhir.rute ?? "GET /api/v1/kos"),
      jumlahKejadian: logSqli.length,
      ringkasan: `Terdeteksi ${logSqli.length} upaya payload SQL Injection pada pencarian kos (ditahan oleh Prisma parameterized query).`,
      buktiLog: logSqli,
    });
  }

  return peringatan;
}

import "server-only";
import fs from "node:fs";
import path from "node:path";

export type JenisKejadianKeamanan =
  | "akses_ditolak"
  | "login_gagal"
  | "kunci_dirotasi"
  | "kunci_dikompromikan"
  | "verifikasi_sertifikat_gagal"
  | "serangan_injeksi_terdeteksi";

type Nilai = string | number;

export interface RekamanLogKeamanan {
  waktu: string;
  sumber: "kosibu-app";
  jenis: JenisKejadianKeamanan;
  [kunci: string]: string | number;
}

const PATH_LOG_TERPUSAT = path.join(
  process.cwd(),
  ".lab",
  "security-events.jsonl",
);

// Jangan pernah mengirim kata sandi, token, kunci privat, atau cookie ke fungsi ini
export function catatKejadian(
  jenis: JenisKejadianKeamanan,
  data: Record<string, Nilai>,
): RekamanLogKeamanan {
  const entri: RekamanLogKeamanan = {
    waktu: new Date().toISOString(),
    sumber: "kosibu-app",
    jenis,
    ...data,
  };
  const baris = JSON.stringify(entri);
  console.warn(baris);

  // Tulis juga ke log JSONL terpusat (kecuali saat mode uji Vitest terisolasi)
  if (process.env.KOSIBU_SECURITY_LOG_FILE !== "off" && !process.env.VITEST) {
    try {
      const target = process.env.KOSIBU_SECURITY_LOG_FILE || PATH_LOG_TERPUSAT;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.appendFileSync(target, `${baris}\n`, "utf8");
    } catch {
      // Jangan pernah menggagalkan alur aplikasi bila disk log sementara tidak tersedia
    }
  }
  return entri;
}

// ani@contoh.test menjadi a***@contoh.test
export const samarkanEmail = (email: string) =>
  email.replace(/^(.).*@/, "$1***@");

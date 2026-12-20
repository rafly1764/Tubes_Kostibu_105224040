import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import { opsiTipeKos } from "@/lib/skema";
import { catatKejadian } from "@/lib/log-keamanan";
import {
  ambilKunciAktifSiapPakai,
  ambilKunciPublikBerdasarkanKid,
  hitungFingerprintKunciPublik,
  type StatusKunci,
} from "@/lib/kripto/manajemen-kunci";

export interface DataKosUntukSertifikat {
  id: number;
  nama: string;
  tipe: "Putra" | "Putri" | "Campuran";
  deskripsi: string;
  tersedia: boolean;
  pemilikId: string | null;
  dibuatPada: Date | string;
}

export const skemaPayloadSertifikatKos = z.strictObject({
  versi: z.literal(1),
  kosId: z.number().int().positive(),
  nama: z.string().min(1).max(120),
  tipe: z.enum(opsiTipeKos),
  deskripsi: z.string().max(500),
  tersedia: z.boolean(),
  pemilikId: z.string().nullable(),
  dibuatPada: z.string().min(1),
  diterbitkanPada: z.string().min(1),
  kid: z.string().min(5).max(120),
  fingerprint: z.string().startsWith("SHA256:"),
});

export const skemaSertifikatKos = z.strictObject({
  algoritma: z.literal("Ed25519"),
  kid: z.string().min(5).max(120),
  fingerprint: z.string().startsWith("SHA256:"),
  payload: skemaPayloadSertifikatKos,
  signature: z.string().min(40).max(256),
});

export type PayloadSertifikatKos = z.infer<typeof skemaPayloadSertifikatKos>;
export type SertifikatKos = z.infer<typeof skemaSertifikatKos>;

export type AlasanGagalVerifikasi =
  | "format_sertifikat_tidak_valid"
  | "kunci_tidak_dikenal"
  | "kunci_dikompromikan"
  | "status_kunci_tidak_diizinkan"
  | "fingerprint_tidak_cocok"
  | "kid_payload_tidak_cocok"
  | "tanda_tangan_tidak_sah"
  | "data_kos_berubah";

export type HasilVerifikasiSertifikat =
  | {
      valid: true;
      status: "TERVERIFIKASI";
      kid: string;
      fingerprint: string;
      statusKunci: StatusKunci;
      detail: string;
    }
  | {
      valid: false;
      status: "DITOLAK";
      alasan: AlasanGagalVerifikasi;
      statusKunci?: StatusKunci;
      detail: string;
    };

/**
 * Serialisasi kanonik deterministik agar urutan kunci JSON selalu identik
 * saat penandatanganan maupun verifikasi Ed25519 (RFC 8032).
 */
export function buatPayloadKanonik(p: PayloadSertifikatKos): string {
  return JSON.stringify({
    versi: p.versi,
    kosId: p.kosId,
    nama: p.nama,
    tipe: p.tipe,
    deskripsi: p.deskripsi,
    tersedia: p.tersedia,
    pemilikId: p.pemilikId,
    dibuatPada: p.dibuatPada,
    diterbitkanPada: p.diterbitkanPada,
    kid: p.kid,
    fingerprint: p.fingerprint,
  });
}

function bandingKonstan(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Menandatangani data kos dari basis data menggunakan kunci privat Ed25519 aktif.
 */
export function tandatanganiSertifikatKos(
  kos: DataKosUntukSertifikat,
): SertifikatKos {
  const kunciAktif = ambilKunciAktifSiapPakai();
  const payload: PayloadSertifikatKos = {
    versi: 1,
    kosId: kos.id,
    nama: kos.nama,
    tipe: kos.tipe,
    deskripsi: kos.deskripsi,
    tersedia: kos.tersedia,
    pemilikId: kos.pemilikId ?? null,
    dibuatPada:
      kos.dibuatPada instanceof Date
        ? kos.dibuatPada.toISOString()
        : String(kos.dibuatPada),
    diterbitkanPada: new Date().toISOString(),
    kid: kunciAktif.kid,
    fingerprint: kunciAktif.fingerprint,
  };

  const kanonik = buatPayloadKanonik(payload);
  // Ed25519 (RFC 8032): parameter algoritma hash wajib null (PureEdDSA / SHA-512 internal)
  const sigBuffer = crypto.sign(
    null,
    Buffer.from(kanonik, "utf8"),
    kunciAktif.privateKey,
  );

  return {
    algoritma: "Ed25519",
    kid: kunciAktif.kid,
    fingerprint: kunciAktif.fingerprint,
    payload,
    signature: sigBuffer.toString("base64url"),
  };
}

/**
 * Memverifikasi sertifikat digital kos secara gagal tertutup (fail-closed):
 * 1. Validasi struktur & algoritma (wajib Ed25519)
 * 2. Periksa keberadaan & status kunci pada registri kunci publik (tolak COMPROMISED)
 * 3. Cocokkan sidik jari SHA-256 kunci publik dengan timingSafeEqual
 * 4. Verifikasi tanda tangan Ed25519
 * 5. Bila kosSaatIni diberikan, pastikan tidak ada penyimpangan dari data DB terkini
 */
export function verifikasiSertifikatKos(
  masukan: unknown,
  kosSaatIni?: DataKosUntukSertifikat,
): HasilVerifikasiSertifikat {
  const parsed = skemaSertifikatKos.safeParse(masukan);
  if (!parsed.success) {
    return {
      valid: false,
      status: "DITOLAK",
      alasan: "format_sertifikat_tidak_valid",
      detail: "Struktur sertifikat tidak sesuai skema Ed25519 Kosibu.",
    };
  }

  const sertifikat = parsed.data;
  if (sertifikat.payload.kid !== sertifikat.kid) {
    return {
      valid: false,
      status: "DITOLAK",
      alasan: "kid_payload_tidak_cocok",
      detail: "Key ID pada header sertifikat berbeda dengan payload.",
    };
  }

  const kunciPublik = ambilKunciPublikBerdasarkanKid(sertifikat.kid);
  if (!kunciPublik) {
    catatKejadian("verifikasi_sertifikat_gagal", {
      alasan: "kunci_tidak_dikenal",
      kid: sertifikat.kid,
      kosId: sertifikat.payload.kosId,
    });
    return {
      valid: false,
      status: "DITOLAK",
      alasan: "kunci_tidak_dikenal",
      detail: `Kunci publik dengan kid '${sertifikat.kid}' tidak terdaftar di registri Kosibu.`,
    };
  }

  if (kunciPublik.status === "COMPROMISED") {
    catatKejadian("verifikasi_sertifikat_gagal", {
      alasan: "kunci_dikompromikan",
      kid: kunciPublik.kid,
      kosId: sertifikat.payload.kosId,
    });
    return {
      valid: false,
      status: "DITOLAK",
      alasan: "kunci_dikompromikan",
      statusKunci: kunciPublik.status,
      detail: `Kunci '${kunciPublik.kid}' telah dicabut karena kompromi (${kunciPublik.alasanCabut ?? "dicabut"}).`,
    };
  }

  if (
    kunciPublik.status !== "ACTIVE" &&
    kunciPublik.status !== "RETIRED_VERIFY_ONLY"
  ) {
    return {
      valid: false,
      status: "DITOLAK",
      alasan: "status_kunci_tidak_diizinkan",
      statusKunci: kunciPublik.status,
      detail: "Status kunci tidak diizinkan untuk verifikasi.",
    };
  }

  // Pastikan keaslian kunci publik dengan menghitung ulang sidik jari SHA-256 SPKI DER
  let fingerprintAktual: string;
  try {
    fingerprintAktual = hitungFingerprintKunciPublik(kunciPublik.publicKeyPem);
  } catch {
    return {
      valid: false,
      status: "DITOLAK",
      alasan: "fingerprint_tidak_cocok",
      detail: "Kunci publik tidak dapat diparsing secara aman.",
    };
  }

  if (
    !bandingKonstan(fingerprintAktual, kunciPublik.fingerprint) ||
    !bandingKonstan(fingerprintAktual, sertifikat.fingerprint) ||
    !bandingKonstan(fingerprintAktual, sertifikat.payload.fingerprint)
  ) {
    catatKejadian("verifikasi_sertifikat_gagal", {
      alasan: "fingerprint_tidak_cocok",
      kid: kunciPublik.kid,
      kosId: sertifikat.payload.kosId,
    });
    return {
      valid: false,
      status: "DITOLAK",
      alasan: "fingerprint_tidak_cocok",
      statusKunci: kunciPublik.status,
      detail: "Sidik jari SHA-256 kunci publik tidak cocok (indikasi pemalsuan kunci).",
    };
  }

  let tandaTanganSah = false;
  try {
    const kanonik = buatPayloadKanonik(sertifikat.payload);
    const sigBuffer = Buffer.from(sertifikat.signature, "base64url");
    if (sigBuffer.length !== 64) {
      tandaTanganSah = false;
    } else {
      const pubKeyObj = crypto.createPublicKey(kunciPublik.publicKeyPem);
      tandaTanganSah = crypto.verify(
        null,
        Buffer.from(kanonik, "utf8"),
        pubKeyObj,
        sigBuffer,
      );
    }
  } catch {
    tandaTanganSah = false;
  }

  if (!tandaTanganSah) {
    catatKejadian("verifikasi_sertifikat_gagal", {
      alasan: "tanda_tangan_tidak_sah",
      kid: kunciPublik.kid,
      kosId: sertifikat.payload.kosId,
    });
    return {
      valid: false,
      status: "DITOLAK",
      alasan: "tanda_tangan_tidak_sah",
      statusKunci: kunciPublik.status,
      detail:
        "Tanda tangan digital Ed25519 tidak sah — data kos telah dimodifikasi atau ditandatangani kunci tidak resmi.",
    };
  }

  if (kosSaatIni) {
    const cocok =
      sertifikat.payload.kosId === kosSaatIni.id &&
      sertifikat.payload.nama === kosSaatIni.nama &&
      sertifikat.payload.tipe === kosSaatIni.tipe &&
      sertifikat.payload.deskripsi === kosSaatIni.deskripsi &&
      sertifikat.payload.tersedia === kosSaatIni.tersedia;

    if (!cocok) {
      catatKejadian("verifikasi_sertifikat_gagal", {
        alasan: "data_kos_berubah",
        kid: kunciPublik.kid,
        kosId: kosSaatIni.id,
      });
      return {
        valid: false,
        status: "DITOLAK",
        alasan: "data_kos_berubah",
        statusKunci: kunciPublik.status,
        detail:
          "Tanda tangan sah pada saat diterbitkan, namun data kos di basis data telah berubah (sertifikat kedaluwarsa).",
      };
    }
  }

  return {
    valid: true,
    status: "TERVERIFIKASI",
    kid: kunciPublik.kid,
    fingerprint: fingerprintAktual,
    statusKunci: kunciPublik.status,
    detail:
      kunciPublik.status === "RETIRED_VERIFY_ONLY"
        ? "Sertifikat digital Ed25519 sah (diverifikasi dengan kunci rotasi lama yang masih dipercaya)."
        : "Sertifikat digital Ed25519 sah dan sesuai dengan data terkini Kosibu.",
  };
}

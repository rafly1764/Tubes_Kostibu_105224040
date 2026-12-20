import "server-only";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { catatKejadian } from "@/lib/log-keamanan";

export type StatusKunci = "ACTIVE" | "RETIRED_VERIFY_ONLY" | "COMPROMISED";

export interface KunciPrivatTerbungkus {
  algoritmaWrap: "AES-256-GCM";
  kdf: "HKDF-SHA256";
  saltB64: string;
  ivB64: string;
  authTagB64: string;
  ciphertextB64: string;
}

export interface EntriKunciTersimpan {
  kid: string;
  algoritma: "Ed25519";
  fingerprint: string;
  publicKeyPem: string;
  status: StatusKunci;
  dibuatPada: string;
  dirotasiPada: string | null;
  dicabutPada: string | null;
  alasanCabut: string | null;
  privateKeyTerbungkus: KunciPrivatTerbungkus;
}

export interface KunciPublikRegistri {
  kid: string;
  algoritma: "Ed25519";
  fingerprint: string;
  publicKeyPem: string;
  status: StatusKunci;
  dibuatPada: string;
  dirotasiPada: string | null;
  dicabutPada: string | null;
  alasanCabut: string | null;
}

export interface KunciAktifSiapPakai {
  kid: string;
  algoritma: "Ed25519";
  fingerprint: string;
  publicKeyPem: string;
  privateKey: crypto.KeyObject;
  status: "ACTIVE";
}

interface BerkasKeystore {
  versi: 1;
  diperbaruiPada: string;
  kunci: EntriKunciTersimpan[];
}

const INFO_HKDF_WRAP = Buffer.from("kosibu:kripto:ed25519-key-wrap:v1", "utf8");
const PATH_KEYSTORE_BAWAAN = path.join(
  process.cwd(),
  ".lab",
  "kosibu-keystore.enc.json",
);

let penyimpananMemoriUji: BerkasKeystore | null = null;
let modeMemoriUji = false;

function ambilRahasiaPembungkus(): Buffer {
  const rahasia =
    process.env.KOSIBU_KEY_WRAP_SECRET ?? process.env.BETTER_AUTH_SECRET ?? "";
  if (rahasia.trim().length < 16) {
    throw new Error(
      "Konfigurasi rahasia pembungkus kunci tidak tersedia (KOSIBU_KEY_WRAP_SECRET / BETTER_AUTH_SECRET minimal 16 karakter).",
    );
  }
  return Buffer.from(rahasia, "utf8");
}

function turunkanKunciPembungkus(salt: Buffer, rahasia?: Buffer): Buffer {
  const ikm = rahasia ?? ambilRahasiaPembungkus();
  return Buffer.from(
    crypto.hkdfSync("sha256", ikm, salt, INFO_HKDF_WRAP, 32),
  );
}

/**
 * Membungkus kunci privat PKCS8 DER menggunakan AES-256-GCM + HKDF-SHA256
 * dengan AAD mengikat Key ID (kid) agar ciphertext tidak bisa dipindah antar kunci.
 */
export function bungkusKunciPrivat(
  privateKeyDer: Buffer,
  kid: string,
  rahasiaOpsional?: Buffer,
): KunciPrivatTerbungkus {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const kek = turunkanKunciPembungkus(salt, rahasiaOpsional);

  const cipher = crypto.createCipheriv("aes-256-gcm", kek, iv);
  cipher.setAAD(Buffer.from(`kosibu:kid:${kid}`, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(privateKeyDer),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    algoritmaWrap: "AES-256-GCM",
    kdf: "HKDF-SHA256",
    saltB64: salt.toString("base64url"),
    ivB64: iv.toString("base64url"),
    authTagB64: authTag.toString("base64url"),
    ciphertextB64: ciphertext.toString("base64url"),
  };
}

/**
 * Membuka bungkus kunci privat secara gagal tertutup (fail-closed).
 * Setiap modifikasi ciphertext, authTag, IV, salt, AAD (kid), atau rahasia akan melempar galat.
 */
export function bukaKunciPrivat(
  terbungkus: KunciPrivatTerbungkus,
  kid: string,
  rahasiaOpsional?: Buffer,
): crypto.KeyObject {
  if (
    terbungkus.algoritmaWrap !== "AES-256-GCM" ||
    terbungkus.kdf !== "HKDF-SHA256"
  ) {
    throw new Error("Format pembungkusan kunci privat tidak didukung.");
  }
  const salt = Buffer.from(terbungkus.saltB64, "base64url");
  const iv = Buffer.from(terbungkus.ivB64, "base64url");
  const authTag = Buffer.from(terbungkus.authTagB64, "base64url");
  const ciphertext = Buffer.from(terbungkus.ciphertextB64, "base64url");

  if (iv.length !== 12 || authTag.length !== 16 || salt.length < 16) {
    throw new Error("Parameter AES-256-GCM pembungkus kunci tidak valid.");
  }

  const kek = turunkanKunciPembungkus(salt, rahasiaOpsional);
  const decipher = crypto.createDecipheriv("aes-256-gcm", kek, iv);
  decipher.setAAD(Buffer.from(`kosibu:kid:${kid}`, "utf8"));
  decipher.setAuthTag(authTag);

  const der = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return crypto.createPrivateKey({ key: der, format: "der", type: "pkcs8" });
}

/**
 * Menghitung sidik jari kriptografis (SHA-256 atas SPKI DER) untuk memverifikasi
 * keaslian kunci publik Ed25519.
 */
export function hitungFingerprintKunciPublik(publicKeyPem: string): string {
  const pubKeyObj = crypto.createPublicKey(publicKeyPem);
  const spkiDer = pubKeyObj.export({ format: "der", type: "spki" });
  const digest = crypto.createHash("sha256").update(spkiDer).digest("base64url");
  return `SHA256:${digest}`;
}

export function bangkitkanEntriKunciEd25519(): EntriKunciTersimpan {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const publicKeyPem = publicKey
    .export({ format: "pem", type: "spki" })
    .toString();
  const privateKeyDer = privateKey.export({
    format: "der",
    type: "pkcs8",
  }) as Buffer;

  const kid = `kosibu-ed25519-${Date.now().toString(36)}-${crypto
    .randomBytes(4)
    .toString("hex")}`;
  const fingerprint = hitungFingerprintKunciPublik(publicKeyPem);
  const privateKeyTerbungkus = bungkusKunciPrivat(privateKeyDer, kid);

  return {
    kid,
    algoritma: "Ed25519",
    fingerprint,
    publicKeyPem,
    status: "ACTIVE",
    dibuatPada: new Date().toISOString(),
    dirotasiPada: null,
    dicabutPada: null,
    alasanCabut: null,
    privateKeyTerbungkus,
  };
}

function ringkasPublik(entri: EntriKunciTersimpan): KunciPublikRegistri {
  return {
    kid: entri.kid,
    algoritma: entri.algoritma,
    fingerprint: entri.fingerprint,
    publicKeyPem: entri.publicKeyPem,
    status: entri.status,
    dibuatPada: entri.dibuatPada,
    dirotasiPada: entri.dirotasiPada,
    dicabutPada: entri.dicabutPada,
    alasanCabut: entri.alasanCabut,
  };
}

function bacaKeystore(): BerkasKeystore {
  if (modeMemoriUji) {
    if (!penyimpananMemoriUji) {
      const awal = bangkitkanEntriKunciEd25519();
      penyimpananMemoriUji = {
        versi: 1,
        diperbaruiPada: awal.dibuatPada,
        kunci: [awal],
      };
    }
    return penyimpananMemoriUji;
  }

  if (fs.existsSync(PATH_KEYSTORE_BAWAAN)) {
    const mentah = fs.readFileSync(PATH_KEYSTORE_BAWAAN, "utf8");
    const parsed = JSON.parse(mentah) as BerkasKeystore;
    if (parsed && parsed.versi === 1 && Array.isArray(parsed.kunci)) {
      const adaAktif = parsed.kunci.some((k) => k.status === "ACTIVE");
      if (adaAktif) return parsed;
    }
  }

  const awal = bangkitkanEntriKunciEd25519();
  const baru: BerkasKeystore = {
    versi: 1,
    diperbaruiPada: awal.dibuatPada,
    kunci: [awal],
  };
  simpanKeystore(baru);
  return baru;
}

function simpanKeystore(ks: BerkasKeystore): void {
  ks.diperbaruiPada = new Date().toISOString();
  if (modeMemoriUji) {
    penyimpananMemoriUji = ks;
    return;
  }
  fs.mkdirSync(path.dirname(PATH_KEYSTORE_BAWAAN), { recursive: true });
  fs.writeFileSync(PATH_KEYSTORE_BAWAAN, JSON.stringify(ks, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
}

/**
 * Mengaktifkan penyimpanan keystore memori terisolasi khusus untuk pengujian Vitest
 * agar uji deterministik dan tidak mengubah berkas runtime lokal.
 */
export function aturModeUjiKeystore(aktif: boolean): void {
  modeMemoriUji = aktif;
  penyimpananMemoriUji = null;
}

export function daftarRegistriKunciPublik(): KunciPublikRegistri[] {
  const ks = bacaKeystore();
  return ks.kunci.map(ringkasPublik);
}

export function ambilKunciPublikBerdasarkanKid(
  kid: string,
): KunciPublikRegistri | null {
  const ks = bacaKeystore();
  const ketemu = ks.kunci.find((k) => k.kid === kid);
  return ketemu ? ringkasPublik(ketemu) : null;
}

export function ambilKunciAktifSiapPakai(): KunciAktifSiapPakai {
  const ks = bacaKeystore();
  const aktif = ks.kunci.find((k) => k.status === "ACTIVE");
  if (!aktif) {
    throw new Error("Tidak ada kunci penanda tangan Ed25519 yang aktif.");
  }
  const privateKey = bukaKunciPrivat(aktif.privateKeyTerbungkus, aktif.kid);
  return {
    kid: aktif.kid,
    algoritma: aktif.algoritma,
    fingerprint: aktif.fingerprint,
    publicKeyPem: aktif.publicKeyPem,
    privateKey,
    status: "ACTIVE",
  };
}

/**
 * Rotasi kunci terjadwal (zero-downtime):
 * Kunci aktif lama diturunkan menjadi RETIRED_VERIFY_ONLY agar sertifikat lama
 * masih dapat diverifikasi, sementara sertifikat baru memakai kunci ACTIVE baru.
 */
export function rotasiKunciPenandaTangan(aktorId: string) {
  const ks = bacaKeystore();
  const sekarang = new Date().toISOString();
  const lama = ks.kunci.find((k) => k.status === "ACTIVE");
  if (lama) {
    lama.status = "RETIRED_VERIFY_ONLY";
    lama.dirotasiPada = sekarang;
  }
  const baru = bangkitkanEntriKunciEd25519();
  ks.kunci.unshift(baru);
  simpanKeystore(ks);

  catatKejadian("kunci_dirotasi", {
    aktorId,
    kidLama: lama?.kid ?? "tidak-ada",
    kidBaru: baru.kid,
    fingerprintBaru: baru.fingerprint,
  });

  return {
    kunciLama: lama ? ringkasPublik(lama) : null,
    kunciBaru: ringkasPublik(baru),
  };
}

/**
 * Penanganan kompromi kunci darurat:
 * Menandai kunci target sebagai COMPROMISED sehingga seluruh sertifikat yang
 * ditandatangani olehnya langsung ditolak gagal tertutup, serta otomatis
 * menerbitkan kunci ACTIVE pengganti bila kunci aktif yang dikompromikan.
 */
export function tanganiKompromiKunci(
  kidTerkompromi: string,
  aktorId: string,
  alasan: string,
) {
  const ks = bacaKeystore();
  const target = ks.kunci.find((k) => k.kid === kidTerkompromi);
  if (!target) return null;

  const sekarang = new Date().toISOString();
  const sebelumnyaAktif = target.status === "ACTIVE";
  target.status = "COMPROMISED";
  target.dicabutPada = sekarang;
  target.alasanCabut = alasan.trim() || "Diduga terjadi kebocoran kunci privat";

  let pengganti: EntriKunciTersimpan | null = null;
  const masihAdaAktif = ks.kunci.some((k) => k.status === "ACTIVE");
  if (sebelumnyaAktif || !masihAdaAktif) {
    pengganti = bangkitkanEntriKunciEd25519();
    ks.kunci.unshift(pengganti);
  }
  simpanKeystore(ks);

  catatKejadian("kunci_dikompromikan", {
    aktorId,
    kidTerkompromi: target.kid,
    kidPengganti: pengganti?.kid ?? "tetap",
    alasan: target.alasanCabut,
  });

  return {
    kunciTerkompromi: ringkasPublik(target),
    kunciPengganti: pengganti ? ringkasPublik(pengganti) : null,
  };
}

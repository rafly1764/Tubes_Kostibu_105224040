import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prisma } from "@/lib/prisma";
import {
  aturModeUjiKeystore,
  hitungFingerprintKunciPublik,
} from "@/lib/kripto/manajemen-kunci";
import { buatPayloadKanonik } from "@/lib/kripto/tanda-tangan";
import { GET as terbitkanSertifikat } from "@/app/api/v1/kos/[id]/sertifikat/route";
import { POST as verifikasiSertifikat } from "@/app/api/v1/kos/[id]/sertifikat/verifikasi/route";
import { GET as daftarKunciPublik } from "@/app/api/v1/kripto/kunci-publik/route";
import { buatDataUji } from "../data-uji";

let kosId = "";

beforeEach(async () => {
  process.env.KOSIBU_KEY_WRAP_SECRET =
    "kunci-uji-sintetis-kosibu-ed25519-wrap-2026";
  aturModeUjiKeystore(true);
  const kos = await buatDataUji();
  kosId = String(kos.id);
});

afterEach(() => {
  aturModeUjiKeystore(false);
});

async function ambilSertifikatAsli(id = kosId) {
  const res = await terbitkanSertifikat(
    new Request(`http://localhost/api/v1/kos/${id}/sertifikat`),
    { params: Promise.resolve({ id }) },
  );
  return { res, body: await res.json() };
}

async function kirimVerifikasi(payload: unknown, id = kosId) {
  const res = await verifikasiSertifikat(
    new Request(`http://localhost/api/v1/kos/${id}/sertifikat/verifikasi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
    { params: Promise.resolve({ id }) },
  );
  return { res, body: await res.json() };
}

describe("Bagian A — Alur Utama Sertifikat Digital Ed25519 Kosibu", () => {
  it("Skenario 1 (Positif): menerbitkan sertifikat Ed25519 dan verifikasi end-to-end berhasil (200)", async () => {
    const { res, body: sertifikat } = await ambilSertifikatAsli();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(sertifikat.algoritma).toBe("Ed25519");
    expect(sertifikat.kid).toMatch(/^kosibu-ed25519-/);
    expect(sertifikat.fingerprint).toMatch(/^SHA256:/);
    expect(Buffer.from(sertifikat.signature, "base64url").length).toBe(64);

    const hasil = await kirimVerifikasi(sertifikat);
    expect(hasil.res.status).toBe(200);
    expect(hasil.body.valid).toBe(true);
    expect(hasil.body.status).toBe("TERVERIFIKASI");
    expect(hasil.body.kid).toBe(sertifikat.kid);
  });

  it("Skenario 2 (Positif): keaslian kunci publik di registri cocok dengan sidik jari SHA-256 dan tidak membocorkan kunci privat", async () => {
    const { body: sertifikat } = await ambilSertifikatAsli();
    const resReg = await daftarKunciPublik();
    expect(resReg.status).toBe(200);

    const reg = await resReg.json();
    const entri = reg.data.find(
      (k: { kid: string }) => k.kid === sertifikat.kid,
    );
    expect(entri).toBeDefined();
    expect(entri.status).toBe("ACTIVE");
    expect(hitungFingerprintKunciPublik(entri.publicKeyPem)).toBe(
      sertifikat.fingerprint,
    );
    expect(JSON.stringify(reg)).not.toContain("PRIVATE KEY");
    expect(entri.privateKeyTerbungkus).toBeUndefined();
  });

  it("Skenario 3 (Negatif — Tampering Data): modifikasi 1 field pada payload ditolak gagal tertutup (422)", async () => {
    const { body: sertifikat } = await ambilSertifikatAsli();
    const palsu = {
      ...sertifikat,
      payload: {
        ...sertifikat.payload,
        tersedia: !sertifikat.payload.tersedia,
      },
    };

    const { res, body } = await kirimVerifikasi(palsu);
    expect(res.status).toBe(422);
    expect(res.headers.get("content-type")).toContain(
      "application/problem+json",
    );
    expect(body.valid).toBe(false);
    expect(body.alasan).toBe("tanda_tangan_tidak_sah");
  });

  it("Skenario 4 (Negatif — Kunci Publik Lain): tanda tangan dari pasangan kunci Ed25519 penyerang ditolak (422)", async () => {
    const { body: sertifikat } = await ambilSertifikatAsli();
    const kunciPenyerang = crypto.generateKeyPairSync("ed25519");
    const kanonik = buatPayloadKanonik(sertifikat.payload);
    const sigPenyerang = crypto
      .sign(null, Buffer.from(kanonik, "utf8"), kunciPenyerang.privateKey)
      .toString("base64url");

    const { res, body } = await kirimVerifikasi({
      ...sertifikat,
      signature: sigPenyerang,
    });
    expect(res.status).toBe(422);
    expect(body.valid).toBe(false);
    expect(body.alasan).toBe("tanda_tangan_tidak_sah");
  });

  it("Skenario 5 (Negatif — Sidik Jari Palsu): modifikasi fingerprint SHA-256 ditolak (422)", async () => {
    const { body: sertifikat } = await ambilSertifikatAsli();
    const { res, body } = await kirimVerifikasi({
      ...sertifikat,
      fingerprint: "SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    });
    expect(res.status).toBe(422);
    expect(body.valid).toBe(false);
    expect(body.alasan).toBe("fingerprint_tidak_cocok");
  });

  it("Skenario 6 (Negatif — Key ID Tidak Dikenal): kid yang tidak ada di registri ditolak gagal tertutup (422)", async () => {
    const { body: sertifikat } = await ambilSertifikatAsli();
    const kidAsing = "kosibu-ed25519-tidak-terdaftar";
    const { res, body } = await kirimVerifikasi({
      ...sertifikat,
      kid: kidAsing,
      payload: { ...sertifikat.payload, kid: kidAsing },
    });
    expect(res.status).toBe(422);
    expect(body.valid).toBe(false);
    expect(body.alasan).toBe("kunci_tidak_dikenal");
  });

  it("Skenario 7 (Negatif — Data Kos Berubah): sertifikat usang ditolak bila data kos di DB telah diubah (422)", async () => {
    const { body: sertifikat } = await ambilSertifikatAsli();
    await prisma.kos.update({
      where: { id: Number(kosId) },
      data: { deskripsi: "Deskripsi baru setelah sertifikat diterbitkan." },
    });

    const { res, body } = await kirimVerifikasi(sertifikat);
    expect(res.status).toBe(422);
    expect(body.valid).toBe(false);
    expect(body.alasan).toBe("data_kos_berubah");
  });
});

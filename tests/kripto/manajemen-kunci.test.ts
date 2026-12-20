import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));

import { ambilSesi } from "@/lib/dal";
import type { Pengguna } from "@/lib/otorisasi";
import {
  aturModeUjiKeystore,
  bukaKunciPrivat,
  bungkusKunciPrivat,
} from "@/lib/kripto/manajemen-kunci";
import { GET as terbitkanSertifikat } from "@/app/api/v1/kos/[id]/sertifikat/route";
import { POST as verifikasiSertifikat } from "@/app/api/v1/kos/[id]/sertifikat/verifikasi/route";
import { GET as daftarKunciPublik } from "@/app/api/v1/kripto/kunci-publik/route";
import { POST as rotasiKunci } from "@/app/api/v1/kripto/kunci/rotasi/route";
import { POST as kompromiKunci } from "@/app/api/v1/kripto/kunci/kompromi/route";
import { A, ADMIN, buatDataUji } from "../data-uji";

const sebagai = (p: Pengguna | null) =>
  vi.mocked(ambilSesi).mockResolvedValue(p);

let kosId = "";

beforeEach(async () => {
  process.env.KOSIBU_KEY_WRAP_SECRET =
    "kunci-uji-sintetis-kosibu-ed25519-wrap-2026";
  aturModeUjiKeystore(true);
  sebagai(ADMIN);
  const kos = await buatDataUji();
  kosId = String(kos.id);
});

afterEach(() => {
  aturModeUjiKeystore(false);
});

async function ambilSertifikat() {
  const res = await terbitkanSertifikat(
    new Request(`http://localhost/api/v1/kos/${kosId}/sertifikat`),
    { params: Promise.resolve({ id: kosId }) },
  );
  return res.json();
}

async function cekSertifikat(sertifikat: unknown) {
  const res = await verifikasiSertifikat(
    new Request(`http://localhost/api/v1/kos/${kosId}/sertifikat/verifikasi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sertifikat),
    }),
    { params: Promise.resolve({ id: kosId }) },
  );
  return { res, body: await res.json() };
}

describe("Bagian B — Fitur Sertifikat Verifikasi & Manajemen Siklus Hidup Kunci", () => {
  it("Uji 1 (Manfaat Sebelum vs Sesudah Fitur): data kos polos tanpa tanda tangan tidak mendeteksi pemalsuan, sedangkan dengan fitur Ed25519 langsung ditolak", async () => {
    // Sebelum fitur: objek JSON polos hasil salin listing diubah penipu — tidak ada bukti kriptografis
    const listingPolosAsli = {
      kosId: Number(kosId),
      nama: "Kos Uji Milik A",
      tersedia: true,
    };
    const listingPolosPalsu = {
      ...listingPolosAsli,
      nama: "Kos Uji Milik A (Promo Palsu)",
    };
    expect(listingPolosPalsu.kosId).toBe(listingPolosAsli.kosId);
    expect("signature" in listingPolosPalsu).toBe(false);

    // Sesudah fitur: sertifikat Ed25519 asli lulus, sedangkan versi yang diubah ditolak 422
    const sertifikatAsli = await ambilSertifikat();
    const hasilAsli = await cekSertifikat(sertifikatAsli);
    expect(hasilAsli.res.status).toBe(200);
    expect(hasilAsli.body.valid).toBe(true);

    const hasilPalsu = await cekSertifikat({
      ...sertifikatAsli,
      payload: {
        ...sertifikatAsli.payload,
        nama: "Kos Uji Milik A (Promo Palsu)",
      },
    });
    expect(hasilPalsu.res.status).toBe(422);
    expect(hasilPalsu.body.valid).toBe(false);
    expect(hasilPalsu.body.alasan).toBe("tanda_tangan_tidak_sah");
  });

  it("Uji 2 (Penyimpanan Terbungkus AES-256-GCM + HKDF): kunci privat aman saat istirahat dan gagal tertutup bila AAD atau kunci pembungkus salah", () => {
    const { privateKey } = crypto.generateKeyPairSync("ed25519");
    const der = privateKey.export({ format: "der", type: "pkcs8" }) as Buffer;
    const kid = "kosibu-ed25519-wrap-uji";

    const terbungkus = bungkusKunciPrivat(der, kid);
    expect(terbungkus.ciphertextB64).not.toBe(der.toString("base64url"));

    // Buka dengan kid & rahasia benar berhasil
    const terbuka = bukaKunciPrivat(terbungkus, kid);
    expect(
      (terbuka.export({ format: "der", type: "pkcs8" }) as Buffer).equals(der),
    ).toBe(true);

    // Buka dengan kid berbeda (AAD mismatch) wajib gagal tertutup
    expect(() => bukaKunciPrivat(terbungkus, "kosibu-ed25519-kid-lain")).toThrow();

    // Buka dengan rahasia berbeda wajib gagal tertutup
    expect(() =>
      bukaKunciPrivat(
        terbungkus,
        kid,
        Buffer.from("rahasia-salah-tidak-cocok-2026", "utf8"),
      ),
    ).toThrow();
  });

  it("Uji 3 (Rotasi Kunci Terjadwal — Zero Downtime): kunci lama menjadi RETIRED_VERIFY_ONLY, sertifikat lama tetap sah, dan sertifikat baru memakai kid baru", async () => {
    const sertifikatLama = await ambilSertifikat();

    sebagai(ADMIN);
    const resRotasi = await rotasiKunci();
    expect(resRotasi.status).toBe(200);
    const bodyRotasi = await resRotasi.json();
    expect(bodyRotasi.kunciLama.kid).toBe(sertifikatLama.kid);
    expect(bodyRotasi.kunciLama.status).toBe("RETIRED_VERIFY_ONLY");
    expect(bodyRotasi.kunciBaru.status).toBe("ACTIVE");
    expect(bodyRotasi.kunciBaru.kid).not.toBe(sertifikatLama.kid);

    // Sertifikat lama tetap terverifikasi (grace period zero-downtime)
    const verifLama = await cekSertifikat(sertifikatLama);
    expect(verifLama.res.status).toBe(200);
    expect(verifLama.body.valid).toBe(true);
    expect(verifLama.body.statusKunci).toBe("RETIRED_VERIFY_ONLY");

    // Sertifikat baru memakai kunci ACTIVE terbaru
    const sertifikatBaru = await ambilSertifikat();
    expect(sertifikatBaru.kid).toBe(bodyRotasi.kunciBaru.kid);
    const verifBaru = await cekSertifikat(sertifikatBaru);
    expect(verifBaru.res.status).toBe(200);
    expect(verifBaru.body.valid).toBe(true);
    expect(verifBaru.body.statusKunci).toBe("ACTIVE");
  });

  it("Uji 4 (Penanganan Kompromi Kunci — Negatif Spesifik): pencabutan COMPROMISED langsung menolak sertifikat lama (422) dan menerbitkan kunci pengganti aktif", async () => {
    const sertifikatSebelumKompromi = await ambilSertifikat();

    sebagai(ADMIN);
    const resKompromi = await kompromiKunci(
      new Request("http://localhost/api/v1/kripto/kunci/kompromi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kid: sertifikatSebelumKompromi.kid,
          alasan: "Simulasi kebocoran kunci privat pada uji kompromi",
        }),
      }),
    );
    expect(resKompromi.status).toBe(200);
    const bodyKompromi = await resKompromi.json();
    expect(bodyKompromi.kunciTerkompromi.status).toBe("COMPROMISED");
    expect(bodyKompromi.kunciPengganti.status).toBe("ACTIVE");

    // Sertifikat dari kunci terkompromi WAJIB langsung ditolak gagal tertutup
    const verifTerkompromi = await cekSertifikat(sertifikatSebelumKompromi);
    expect(verifTerkompromi.res.status).toBe(422);
    expect(verifTerkompromi.body.valid).toBe(false);
    expect(verifTerkompromi.body.alasan).toBe("kunci_dikompromikan");
    expect(verifTerkompromi.body.statusKunci).toBe("COMPROMISED");

    // Sertifikat baru yang diterbitkan ulang dengan kunci pengganti langsung valid
    const sertifikatPengganti = await ambilSertifikat();
    expect(sertifikatPengganti.kid).toBe(bodyKompromi.kunciPengganti.kid);
    const verifPengganti = await cekSertifikat(sertifikatPengganti);
    expect(verifPengganti.res.status).toBe(200);
    expect(verifPengganti.body.valid).toBe(true);

    // Registri kunci publik mencerminkan status COMPROMISED dan ACTIVE terbaru
    const reg = await (await daftarKunciPublik()).json();
    expect(
      reg.data.some(
        (k: { kid: string; status: string }) =>
          k.kid === sertifikatSebelumKompromi.kid && k.status === "COMPROMISED",
      ),
    ).toBe(true);
  });

  it("Uji 5 (Kontrol Akses Manajemen Kunci — Negatif Spesifik): Tamu (401) dan PENGGUNA biasa (403) ditolak saat rotasi atau lapor kompromi", async () => {
    const sertifikat = await ambilSertifikat();

    // Tamu -> 401
    sebagai(null);
    expect((await rotasiKunci()).status).toBe(401);
    expect(
      (
        await kompromiKunci(
          new Request("http://localhost/api/v1/kripto/kunci/kompromi", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kid: sertifikat.kid,
              alasan: "Percobaan tanpa sesi",
            }),
          }),
        )
      ).status,
    ).toBe(401);

    // PENGGUNA biasa -> 403
    sebagai(A);
    expect((await rotasiKunci()).status).toBe(403);
    expect(
      (
        await kompromiKunci(
          new Request("http://localhost/api/v1/kripto/kunci/kompromi", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kid: sertifikat.kid,
              alasan: "Percobaan non-admin",
            }),
          }),
        )
      ).status,
    ).toBe(403);
  });

  it("Uji 6 (Negatif Spesifik — Kompromi kid Tidak Ada): mengembalikan 404 Not Found Problem Details", async () => {
    sebagai(ADMIN);
    const res = await kompromiKunci(
      new Request("http://localhost/api/v1/kripto/kunci/kompromi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kid: "kosibu-ed25519-tidak-ada",
          alasan: "Pengujian kid tidak terdaftar",
        }),
      }),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain(
      "application/problem+json",
    );
  });
});

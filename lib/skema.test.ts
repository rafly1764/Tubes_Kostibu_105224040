import { describe, expect, it } from "vitest";
import {
  skemaId,
  skemaKosBaru,
  skemaKosDasar,
  skemaKosUbah,
  skemaKueriKos,
} from "./skema";

const sah = {
  nama: "Kos Melati Demak",
  tipe: "Putri" as const,
  deskripsi: "Kamar nyaman dekat pusat kota.",
};

describe("skemaKosDasar (z.strictObject)", () => {
  it.each([
    ["data lengkap", sah],
    ["nama tepat 3 karakter (batas bawah)", { ...sah, nama: "A12" }],
    [
      "nama tepat 80 karakter & deskripsi 500 karakter (batas atas)",
      { ...sah, nama: "K".repeat(80), deskripsi: "D".repeat(500) },
    ],
  ])("menerima %s", (_, data) => {
    expect(skemaKosDasar.safeParse(data).success).toBe(true);
  });

  it.each([
    ["nama 2 karakter", { ...sah, nama: "AB" }, "nama"],
    ["nama hanya spasi", { ...sah, nama: "   " }, "nama"],
    ["nama 81 karakter", { ...sah, nama: "K".repeat(81) }, "nama"],
    ["deskripsi 501 karakter", { ...sah, deskripsi: "D".repeat(501) }, "deskripsi"],
    ["tipe di luar pilihan", { ...sah, tipe: "Apartemen" }, "tipe"],
  ])("menolak %s pada field yang tepat", (_, data, field) => {
    const hasil = skemaKosDasar.safeParse(data);
    expect(hasil.success).toBe(false);
    expect(hasil.error?.issues[0].path).toEqual([field]);
  });

  it("menolak field tambahan pemilikId (anti mass assignment)", () => {
    const hasil = skemaKosDasar.safeParse({ ...sah, pemilikId: "u-lain" });
    expect(hasil.success).toBe(false);
  });
});

describe("skemaKosBaru, skemaKosUbah, skemaKueriKos, dan skemaId", () => {
  it("skemaKosBaru memberi nilai default tersedia=true", () => {
    const hasil = skemaKosBaru.safeParse(sah);
    expect(hasil.success).toBe(true);
    if (hasil.success) expect(hasil.data.tersedia).toBe(true);
  });

  it("skemaKosUbah menolak objek kosong dan field asing", () => {
    expect(skemaKosUbah.safeParse({}).success).toBe(false);
    expect(
      skemaKosUbah.safeParse({ nama: "Kos Baru", pemilikId: "u-2" }).success,
    ).toBe(false);
    expect(skemaKosUbah.safeParse({ tersedia: false }).success).toBe(true);
  });

  it("skemaKueriKos memeriksa batas paginasi dan q", () => {
    expect(skemaKueriKos.safeParse({ halaman: "1", batas: "50" }).success).toBe(
      true,
    );
    expect(skemaKueriKos.safeParse({ batas: "51" }).success).toBe(false);
    expect(skemaKueriKos.safeParse({ q: "a".repeat(51) }).success).toBe(false);
  });

  it("skemaId hanya menerima bilangan bulat positif", () => {
    expect(skemaId.safeParse("42").success).toBe(true);
    expect(skemaId.safeParse("0").success).toBe(false);
    expect(skemaId.safeParse("abc").success).toBe(false);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  ambilKosMilik,
  daftarKosMilik,
  hapusKosMilik,
} from "@/lib/layanan/kos";
import type { Pengguna } from "@/lib/otorisasi";
import { bersihkanDb, buatAkunUji, buatKosUji } from "../fixture";

let penggunaA: Pengguna;
let penggunaB: Pengguna;
let admin: Pengguna;

beforeEach(async () => {
  await bersihkanDb();
  const a = await buatAkunUji("pemilik-a");
  const b = await buatAkunUji("pemilik-b");
  const adm = await buatAkunUji("admin-dal", "ADMIN");
  penggunaA = { id: a.id, peran: a.peran };
  penggunaB = { id: b.id, peran: b.peran };
  admin = { id: adm.id, peran: adm.peran };

  await buatKosUji(penggunaA.id, "Kos Melati A", "Putri");
});

describe("DAL layanan kos dengan basis data uji (produk_uji)", () => {
  it("daftarKosMilik hanya mengembalikan kos milik pemanggil", async () => {
    await buatKosUji(penggunaB.id, "Kos Cendana B", "Putra");
    const hasil = await daftarKosMilik(penggunaA);
    expect(hasil.map((k) => k.nama)).toEqual(["Kos Melati A"]);
  });

  it("ambilKosMilik untuk kos milik pengguna lain menghasilkan null", async () => {
    const milikB = await buatKosUji(penggunaB.id, "Kos Rahasia B", "Campuran");
    expect(await ambilKosMilik(penggunaA, milikB.id)).toBeNull();
  });

  it("hapusKosMilik terhadap kos milik pengguna lain tidak menghapus apa pun", async () => {
    const milikB = await buatKosUji(penggunaB.id, "Kos Jangan Dihapus", "Putra");
    const terhapus = await hapusKosMilik(penggunaA, milikB.id);
    expect(terhapus).toBe(false);
    expect(await prisma.kos.count({ where: { id: milikB.id } })).toBe(1);
  });

  it("ADMIN dapat melihat dan mengambil kos milik pengguna lain", async () => {
    const milikB = await buatKosUji(penggunaB.id, "Kos Kelola Admin", "Putri");
    const semua = await daftarKosMilik(admin);
    expect(semua.length).toBe(2);
    const ditemukan = await ambilKosMilik(admin, milikB.id);
    expect(ditemukan?.nama).toBe("Kos Kelola Admin");
  });
});

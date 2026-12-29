import { describe, expect, it } from "vitest";
import { boleh, cakupanKos, type Izin, type Peran } from "./otorisasi";

describe("Matriks akses RBAC (lib/otorisasi.ts)", () => {
  it.each<[Peran, Izin, boolean]>([
    ["PENGGUNA", "kos:buat", true],
    ["PENGGUNA", "kos:kelola-semua", false],
    ["PENGGUNA", "pengguna:lihat", false],
    ["PENGGUNA", "pengguna:ubah-peran", false],
    ["PENGGUNA", "kripto:kelola-kunci", false],
    ["ADMIN", "kos:buat", true],
    ["ADMIN", "kos:kelola-semua", true],
    ["ADMIN", "pengguna:lihat", true],
    ["ADMIN", "pengguna:ubah-peran", true],
    ["ADMIN", "kripto:kelola-kunci", true],
  ])("%s, izin %s: %s", (peran, izin, hasil) => {
    expect(boleh({ id: "u-uji", peran }, izin)).toBe(hasil);
  });

  it("cakupanKos membatasi PENGGUNA pada pemilikId sendiri dan membuka semua untuk ADMIN", () => {
    expect(cakupanKos({ id: "u-1", peran: "PENGGUNA" })).toEqual({
      pemilikId: "u-1",
    });
    expect(cakupanKos({ id: "u-admin", peran: "ADMIN" })).toEqual({});
  });
});

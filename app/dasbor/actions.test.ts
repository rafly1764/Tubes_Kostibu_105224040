import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("@/lib/layanan/kos", () => ({
  buatKosMilik: vi.fn(),
  hapusKosMilik: vi.fn(),
}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

import { buatKos, hapusKos } from "./actions";
import { ambilSesi } from "@/lib/dal";
import { buatKosMilik, hapusKosMilik } from "@/lib/layanan/kos";
import { revalidatePath, updateTag } from "next/cache";

function form(isi: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(isi)) fd.set(k, v);
  return fd;
}

const sah = {
  nama: "Kos Melati Demak",
  tipe: "Putri",
  deskripsi: "Data sintetis untuk unit test Server Action.",
};

describe("Server Action buatKos (dengan vi.mock)", () => {
  it("tanpa sesi: ditolak dan DAL buatKosMilik tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await buatKos({}, form(sah));
    expect(hasil.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(buatKosMilik).not.toHaveBeenCalled();
  });

  it("isian tidak valid: mengembalikan galat field dan tidak memanggil DAL", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    const hasil = await buatKos({}, form({ ...sah, nama: "AB" }));
    expect(hasil.galat?.nama).toBeDefined();
    expect(buatKosMilik).not.toHaveBeenCalled();
  });

  it("pemilik diambil dari sesi, bukan dari formulir (pemilikId asing diabaikan)", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    const hasil = await buatKos({}, form({ ...sah, pemilikId: "u-2" }));
    expect(hasil.pesan).toBe("Kos tersimpan.");
    expect(buatKosMilik).toHaveBeenCalledWith(
      { id: "u-1", peran: "PENGGUNA" },
      expect.objectContaining({ nama: sah.nama, tipe: "Putri", tersedia: true }),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/dasbor");
    expect(updateTag).toHaveBeenCalledWith("kos");
  });
});

describe("Server Action hapusKos (dengan vi.mock)", () => {
  it("tanpa sesi: ditolak dan hapusKosMilik tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await hapusKos({}, form({ id: "9001" }));
    expect(hasil.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(hapusKosMilik).not.toHaveBeenCalled();
  });

  it("ID tidak valid: ditolak sebelum menyentuh DAL", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    const hasil = await hapusKos({}, form({ id: "bukan-angka" }));
    expect(hasil.pesan).toBe("ID kos tidak valid.");
    expect(hapusKosMilik).not.toHaveBeenCalled();
  });

  it("bukan pemilik (hapusKosMilik -> false): mengembalikan Kos tidak ditemukan", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(hapusKosMilik).mockResolvedValue(false);
    const hasil = await hapusKos({}, form({ id: "9002" }));
    expect(hasil.pesan).toBe("Kos tidak ditemukan.");
    expect(hapusKosMilik).toHaveBeenCalledWith(
      { id: "u-1", peran: "PENGGUNA" },
      9002,
    );
  });

  it("pemilik sah (hapusKosMilik -> true): menghapus dan membatalkan cache", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(hapusKosMilik).mockResolvedValue(true);
    const hasil = await hapusKos({}, form({ id: "9001" }));
    expect(hasil.pesan).toBe("Kos dihapus.");
    expect(updateTag).toHaveBeenCalledWith("kos");
  });
});

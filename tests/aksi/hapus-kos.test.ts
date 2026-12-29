import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));

import { ambilSesi } from "@/lib/dal";
import { hapusKos } from "@/app/dasbor/actions";
import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/otorisasi";
import { A, B, buatDataUji } from "../data-uji";

const sebagai = (p: Pengguna | null) =>
  vi.mocked(ambilSesi).mockResolvedValue(p);

let id = 0;
const kirim = () => {
  const fd = new FormData();
  fd.set("id", String(id));
  return hapusKos({}, fd);
};
const sisa = () => prisma.kos.count({ where: { id } });

beforeEach(async () => {
  id = (await buatDataUji()).id;
});

describe("Server Action hapusKos dipanggil langsung", () => {
  it.each<[string, Pengguna | null, string, number]>([
    ["tanpa sesi", null, "Silakan masuk terlebih dahulu.", 1],
    ["pengguna lain (IDOR)", B, "Kos tidak ditemukan.", 1],
    ["pemilik", A, "Kos dihapus.", 0],
  ])("%s", async (_nama, p, pesan, jumlahSisa) => {
    sebagai(p);
    expect((await kirim()).pesan).toBe(pesan);
    expect(await sisa()).toBe(jumlahSisa);
  });
});

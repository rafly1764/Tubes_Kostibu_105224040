import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/otorisasi";

export const A: Pengguna = { id: "uji-a", peran: "PENGGUNA" };
export const B: Pengguna = { id: "uji-b", peran: "PENGGUNA" };
export const ADMIN: Pengguna = { id: "uji-admin", peran: "ADMIN" };

const akun = (p: Pengguna) => ({
  id: p.id,
  name: p.id,
  email: `${p.id}@contoh.test`,
  emailVerified: false,
  role: p.peran,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export async function buatDataUji() {
  if (!/(_uji|produk_test)/.test(process.env.DATABASE_URL ?? "")) {
    throw new Error("Pengujian wajib memakai basis data uji (produk_uji).");
  }

  await prisma.ulasan.deleteMany();
  await prisma.kos.deleteMany();
  await prisma.user.deleteMany({
    where: { email: { endsWith: "@contoh.test" } },
  });
  await prisma.user.createMany({ data: [A, B, ADMIN].map(akun) });

  return prisma.kos.create({
    data: {
      nama: "Kos Anggrek Uji",
      tipe: "Putri",
      deskripsi: "Data uji otorisasi dan kepemilikan.",
      tersedia: true,
      pemilikId: A.id,
    },
  });
}

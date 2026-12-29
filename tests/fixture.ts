import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { TipeKos } from "@/generated/prisma/client";
import type { Peran } from "@/lib/otorisasi";

export async function bersihkanDb() {
  await prisma.ulasan.deleteMany();
  await prisma.kos.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();
}

export async function buatAkunUji(
  nama: string,
  peran: Peran = "PENGGUNA",
) {
  const email = `${nama}@uji.local`;
  const password = process.env.SANDI_UJI ?? "Sandi-Uji-Kosibu-2026!";

  const hasil = await auth.api.signUpEmail({
    body: {
      name: nama,
      email,
      password,
    },
  });

  if (peran === "ADMIN") {
    await prisma.user.update({
      where: { id: hasil.user.id },
      data: { role: "ADMIN" },
    });
  }

  return { id: hasil.user.id, email, peran };
}

export async function buatKosUji(
  pemilikId: string,
  nama: string,
  tipe: TipeKos = "Putri",
  id?: number,
  tersedia = true,
) {
  const kos = await prisma.kos.create({
    data: {
      ...(id !== undefined ? { id } : {}),
      nama,
      tipe,
      deskripsi: "Data sintetis untuk pengujian otomatis Kosibu.",
      tersedia,
      pemilikId,
    },
  });

  if (id !== undefined) {
    await prisma.$executeRaw`SELECT setval(pg_get_serial_sequence('"Kos"', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM "Kos"), ${id}))`;
  }

  return kos;
}

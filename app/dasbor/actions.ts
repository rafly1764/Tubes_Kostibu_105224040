"use server";

import { z } from "zod";
import { revalidatePath, revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { skemaKosDasar } from "@/lib/skema";
import { buatKosMilik, hapusKosMilik } from "@/lib/layanan/kos";

export type StatusAksi = {
  pesan?: string;
  galat?: Partial<Record<string, string[]>>;
};

const IdKos = z.coerce.number().int().positive();

export async function hapusKos(
  _s: StatusAksi,
  fd: FormData,
): Promise<StatusAksi> {
  const p = await ambilSesi(); // 1. sesi
  if (!p) return { pesan: "Silakan masuk terlebih dahulu." };

  const id = IdKos.safeParse(fd.get("id")); // 2. validasi
  if (!id.success) return { pesan: "ID kos tidak valid." };

  try {
    const terhapus = await hapusKosMilik(p, id.data); // 3. kepemilikan di kueri
    if (!terhapus) return { pesan: "Kos tidak ditemukan." };
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2003"
    ) {
      return { pesan: "Kos masih memiliki ulasan terkait." };
    }
    throw e;
  }

  revalidatePath("/dasbor");
  revalidateTag("kos", "max");
  return { pesan: "Kos dihapus." };
}

export async function buatKos(
  _s: StatusAksi,
  fd: FormData,
): Promise<StatusAksi> {
  const p = await ambilSesi(); // 1. sesi
  if (!p) return { pesan: "Silakan masuk terlebih dahulu." };

  if (!boleh(p, "kos:buat")) return { pesan: "Akses ditolak." }; // 2. izin

  const h = skemaKosDasar.safeParse(Object.fromEntries(fd)); // 3. validasi tanpa pemilikId
  if (!h.success) {
    return {
      pesan: "Periksa kembali isian formulir.",
      galat: z.flattenError(h.error).fieldErrors,
    };
  }

  try {
    await buatKosMilik(p, { ...h.data, tersedia: true });
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return { pesan: "Nama kos ini sudah terdaftar." };
    }
    throw e;
  }

  revalidatePath("/dasbor");
  revalidateTag("kos", "max");
  return { pesan: "Kos tersimpan." };
}

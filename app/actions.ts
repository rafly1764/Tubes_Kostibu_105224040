"use server";

import { z } from "zod";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "../lib/prisma";
import { ambilSesi } from "../lib/dal";
import { boleh, cakupanKos } from "../lib/otorisasi";
import { buatKosMilik, hapusKosMilik } from "../lib/layanan/kos";
import { skemaKosDasar } from "../lib/skema";

export type StatusForm = {
  pesan?: string;
  galat?: Partial<Record<string, string[]>>;
};

// 1. CREATE (Tambah Kos - wajib sesi & izin kos:buat)
export async function tambahKos(
  _state: StatusForm,
  formData: FormData,
): Promise<StatusForm> {
  const p = await ambilSesi();
  if (!p) return { pesan: "Silakan masuk terlebih dahulu." };
  if (!boleh(p, "kos:buat")) return { pesan: "Akses ditolak." };

  const hasil = skemaKosDasar.safeParse({
    nama: formData.get("nama"),
    tipe: formData.get("tipe"),
    deskripsi: formData.get("deskripsi"),
  });

  if (!hasil.success) {
    return { galat: z.flattenError(hasil.error).fieldErrors };
  }

  try {
    await buatKosMilik(p, {
      nama: hasil.data.nama,
      tipe: hasil.data.tipe,
      deskripsi: hasil.data.deskripsi,
      tersedia: true,
    });
  } catch (error) {
    console.error("Galat Tambah Kos:", error);
    const err = error as { code?: string };
    if (err.code === "P2002") {
      return { pesan: "Gagal: Nama Kos ini sudah terdaftar!" };
    }
    return { pesan: "Terjadi kesalahan sistem saat menyimpan." };
  }

  revalidatePath("/");
  revalidatePath("/kos");
  revalidatePath("/dasbor");
  revalidateTag("kos", "max");
  redirect("/dasbor");
}

// 2. READ (Tampil Semua Kos)
export async function getSemuaKos() {
  return await prisma.kos.findMany({
    orderBy: { dibuatPada: "desc" },
  });
}

// 3. UPDATE (Ubah Tipe Kos - wajib sesi & kepemilikan)
export async function ubahKos(
  id: number,
  tipeBaru: "Putra" | "Putri" | "Campuran",
) {
  const p = await ambilSesi();
  if (!p) return { error: "Silakan masuk terlebih dahulu." };

  try {
    const hasil = await prisma.kos.updateMany({
      where: { id, ...cakupanKos(p) },
      data: { tipe: tipeBaru },
    });
    if (hasil.count === 0) return { error: "Kos tidak ditemukan." };
    revalidatePath("/");
    revalidatePath("/dasbor");
    revalidateTag("kos", "max");
    return { success: true };
  } catch (error) {
    console.error("Galat Ubah Kos:", error);
    return { error: "Gagal mengubah tipe Kos." };
  }
}

// 4. DELETE (Hapus Kos - wajib sesi & kepemilikan)
export async function hapusKos(id: number) {
  const p = await ambilSesi();
  if (!p) return { error: "Silakan masuk terlebih dahulu." };

  try {
    const terhapus = await hapusKosMilik(p, id);
    if (!terhapus) return { error: "Kos tidak ditemukan." };
    revalidatePath("/");
    revalidatePath("/dasbor");
    revalidateTag("kos", "max");
    return { success: true };
  } catch (error) {
    console.error("Galat Hapus Kos:", error);
    return { error: "Gagal menghapus Kos." };
  }
}

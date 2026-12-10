"use server";

import { z } from "zod";
import { prisma } from "../lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { skemaKosDasar } from "../lib/skema";

export type StatusForm = {
  pesan?: string;
  galat?: Partial<Record<string, string[]>>;
};

// 1. CREATE (Tambah Kos - Menggunakan skemaKosDasar bersama dengan API Modul 8)
export async function tambahKos(
  _state: StatusForm,
  formData: FormData,
): Promise<StatusForm> {
  const hasil = skemaKosDasar.safeParse({
    nama: formData.get("nama"),
    tipe: formData.get("tipe"),
    deskripsi: formData.get("deskripsi"),
  });

  if (!hasil.success) {
    return { galat: z.flattenError(hasil.error).fieldErrors };
  }

  try {
    await prisma.kos.create({
      data: {
        nama: hasil.data.nama,
        tipe: hasil.data.tipe,
        deskripsi: hasil.data.deskripsi,
        tersedia: true,
      },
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
  redirect("/dashboard");
}

// 2. READ (Tampil Semua Kos)
export async function getSemuaKos() {
  return await prisma.kos.findMany({
    orderBy: { dibuatPada: "desc" },
  });
}

// 3. UPDATE (Ubah Tipe Kos)
export async function ubahKos(
  id: number,
  tipeBaru: "Putra" | "Putri" | "Campuran",
) {
  try {
    await prisma.kos.update({
      where: { id },
      data: { tipe: tipeBaru },
    });
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error("Galat Ubah Kos:", error);
    return { error: "Gagal mengubah tipe Kos." };
  }
}

// 4. DELETE (Hapus Kos dengan Transaksi)
export async function hapusKos(id: number) {
  try {
    await prisma.$transaction([
      prisma.ulasan.deleteMany({ where: { kosId: id } }),
      prisma.kos.delete({ where: { id } }),
    ]);
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error("Galat Hapus Kos:", error);
    return { error: "Gagal menghapus Kos." };
  }
}

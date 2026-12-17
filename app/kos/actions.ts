"use server";

import { z } from "zod";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ambilSesi } from "@/lib/dal";
import { cakupanKos } from "@/lib/otorisasi";
import { hapusKosMilik } from "@/lib/layanan/kos";
import { skemaKos, skemaUlasan } from "@/lib/skema";

export type StatusForm = {
  pesan?: string;
  galat?: Partial<Record<string, string[]>>;
};

function ambilKodePrisma(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const kode = (error as { code: unknown }).code;
    return typeof kode === "string" ? kode : undefined;
  }
  return undefined;
}

export async function ubahKos(
  id: number,
  _s: StatusForm,
  formData: FormData,
): Promise<StatusForm> {
  const p = await ambilSesi();
  if (!p) return { pesan: "Silakan masuk terlebih dahulu." };

  const hasil = skemaKos.safeParse(Object.fromEntries(formData));
  if (!hasil.success) {
    return { galat: z.flattenError(hasil.error).fieldErrors };
  }

  const diperbarui = await prisma.kos.updateMany({
    where: { id, ...cakupanKos(p) },
    data: hasil.data,
  });
  if (diperbarui.count === 0) {
    return { pesan: "Kos tidak ditemukan." };
  }

  revalidatePath("/kos");
  revalidatePath("/dasbor");
  revalidatePath(`/kos/${id}`);
  revalidateTag("kos", "max");
  return { pesan: "Perubahan disimpan." };
}

export async function hapusKos(id: number) {
  const p = await ambilSesi();
  if (!p) {
    throw new Error("Silakan masuk terlebih dahulu.");
  }

  try {
    const terhapus = await hapusKosMilik(p, id);
    if (!terhapus) {
      throw new Error("Kos tidak ditemukan.");
    }
  } catch (error) {
    const kode = ambilKodePrisma(error);
    if (kode === "P2003") {
      throw new Error(
        "Kos tidak dapat dihapus karena masih memiliki ulasan terkait.",
      );
    }
    throw error;
  }

  revalidatePath("/kos");
  revalidatePath("/dasbor");
  revalidateTag("kos", "max");
  redirect("/dasbor");
}

export async function tambahUlasan(
  kosId: number,
  _s: StatusForm,
  formData: FormData,
): Promise<StatusForm> {
  const p = await ambilSesi();
  if (!p) return { pesan: "Silakan masuk terlebih dahulu untuk mengulas." };

  const hasil = skemaUlasan.safeParse(Object.fromEntries(formData));
  if (!hasil.success) {
    return { galat: z.flattenError(hasil.error).fieldErrors };
  }

  try {
    await prisma.ulasan.create({
      data: {
        kosId,
        namaPenyewa: hasil.data.namaPenyewa,
        komentar: hasil.data.komentar,
        nilai: hasil.data.nilai,
      },
    });
  } catch (error) {
    if (ambilKodePrisma(error) === "P2002") {
      return {
        pesan: "Nama penyewa ini sudah pernah memberi ulasan pada kos ini.",
      };
    }
    throw error;
  }

  revalidatePath(`/kos/${kosId}`);
  return { pesan: "Ulasan berhasil disimpan." };
}

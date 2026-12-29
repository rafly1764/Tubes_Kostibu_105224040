import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { cakupanKos, type Pengguna } from "@/lib/otorisasi";
import type { TipeKos } from "@/generated/prisma/client";

// Data bersama: sama untuk semua pengunjung publik dan jarang berubah
export async function daftarKosPublik() {
  "use cache";
  cacheLife("hours");
  cacheTag("kos");

  const daftarKos = await prisma.kos.findMany({
    orderBy: { id: "asc" },
    include: {
      _count: {
        select: { ulasan: true },
      },
    },
  });

  // Waktu pengambilan ikut tersimpan sehingga perilaku cache dapat diamati
  return { daftarKos, diambilPada: new Date().toISOString() };
}

export type MasukanKosBaru = {
  nama: string;
  tipe: TipeKos;
  deskripsi: string;
  tersedia?: boolean;
};

// Daftar kos dalam cakupan kepemilikan pengguna (ADMIN melihat semua)
export function daftarKosMilik(p: Pengguna) {
  return prisma.kos.findMany({
    where: cakupanKos(p),
    select: {
      id: true,
      nama: true,
      tipe: true,
      deskripsi: true,
      tersedia: true,
      pemilikId: true,
    },
    orderBy: { id: "desc" },
  });
}

// Ambil satu kos hanya jika berada dalam cakupan kepemilikan pengguna
export function ambilKosMilik(p: Pengguna, id: number) {
  return prisma.kos.findFirst({
    where: { id, ...cakupanKos(p) },
    select: {
      id: true,
      nama: true,
      tipe: true,
      deskripsi: true,
      tersedia: true,
      pemilikId: true,
    },
  });
}

// Hapus kos hanya jika berada dalam cakupan kepemilikan pengguna
export async function hapusKosMilik(p: Pengguna, id: number) {
  const hasil = await prisma.kos.deleteMany({
    where: { id, ...cakupanKos(p) },
  });
  return hasil.count > 0; // false: tidak ada, atau bukan milik p
}

// Buat kos baru: pemilikId selalu dari sesi, tidak pernah dari formulir/body
export function buatKosMilik(p: Pengguna, data: MasukanKosBaru) {
  return prisma.kos.create({
    data: {
      nama: data.nama,
      tipe: data.tipe,
      deskripsi: data.deskripsi,
      tersedia: data.tersedia ?? true,
      pemilikId: p.id,
    },
  });
}

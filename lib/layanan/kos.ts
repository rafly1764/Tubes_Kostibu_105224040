import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";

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

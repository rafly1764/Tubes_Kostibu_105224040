import "server-only";
import { prisma } from "@/lib/prisma";

// AMAN: query builder selalu mengirim nilai sebagai parameter
export async function cariKos(q: string) {
  return prisma.kos.findMany({
    where: {
      tersedia: true,
      nama: { contains: q, mode: "insensitive" },
    },
    select: {
      id: true,
      nama: true,
      tipe: true,
      deskripsi: true,
      tersedia: true,
    },
    orderBy: { id: "asc" },
    take: 50,
  });
}

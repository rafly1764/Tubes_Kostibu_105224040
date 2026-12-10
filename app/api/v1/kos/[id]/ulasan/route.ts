import { prisma } from "@/lib/prisma";
import { bacaId, problem } from "@/lib/api/problem";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/v1/kos/{id}/ulasan: resource bersarang dari relasi Modul 6
export async function GET(_request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) {
    return problem(400, "Bad Request", {
      detail: "id harus bilangan bulat positif.",
    });
  }

  const kos = await prisma.kos.findUnique({
    where: { id },
    select: { ulasan: { orderBy: { id: "desc" } } },
  });

  if (!kos) {
    return problem(404, "Not Found", { detail: `Kos ${id} tidak ditemukan.` });
  }

  return Response.json({ data: kos.ulasan });
}

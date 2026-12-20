import { prisma } from "@/lib/prisma";
import { bacaId, problem } from "@/lib/api/problem";
import { tandatanganiSertifikatKos } from "@/lib/kripto/tanda-tangan";

type Konteks = { params: Promise<{ id: string }> };

// GET /api/v1/kos/{id}/sertifikat — terbitkan sertifikat digital Ed25519 untuk data kos
export async function GET(_request: Request, konteks: Konteks) {
  const id = await bacaId(konteks.params);
  if (!id) {
    return problem(400, "Bad Request", {
      detail: "Parameter id harus bilangan bulat positif.",
    });
  }

  const kos = await prisma.kos.findUnique({ where: { id } });
  if (!kos) {
    return problem(404, "Not Found", {
      detail: `Kos ${id} tidak ditemukan.`,
    });
  }

  try {
    const sertifikat = tandatanganiSertifikatKos(kos);
    return Response.json(sertifikat, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return problem(503, "Service Unavailable", {
      detail: "Layanan penandatanganan digital belum siap.",
    });
  }
}

import { prisma } from "@/lib/prisma";
import { bacaId, bacaJson, problem } from "@/lib/api/problem";
import { verifikasiSertifikatKos } from "@/lib/kripto/tanda-tangan";

type Konteks = { params: Promise<{ id: string }> };

// POST /api/v1/kos/{id}/sertifikat/verifikasi — verifikasi sertifikat Ed25519 (fail-closed)
export async function POST(request: Request, konteks: Konteks) {
  const id = await bacaId(konteks.params);
  if (!id) {
    return problem(400, "Bad Request", {
      detail: "Parameter id harus bilangan bulat positif.",
    });
  }

  const body = await bacaJson(request);
  if (!body.ok) return body.res;

  const kos = await prisma.kos.findUnique({ where: { id } });
  if (!kos) {
    return problem(404, "Not Found", {
      detail: `Kos ${id} tidak ditemukan.`,
    });
  }

  const hasil = verifikasiSertifikatKos(body.data, kos);
  if (!hasil.valid) {
    return Response.json(
      {
        type: "about:blank",
        title: "Unprocessable Entity",
        status: 422,
        detail: hasil.detail,
        valid: false,
        statusVerifikasi: hasil.status,
        alasan: hasil.alasan,
        ...(hasil.statusKunci ? { statusKunci: hasil.statusKunci } : {}),
      },
      {
        status: 422,
        headers: {
          "Content-Type": "application/problem+json",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  return Response.json(hasil, {
    headers: { "Cache-Control": "no-store" },
  });
}

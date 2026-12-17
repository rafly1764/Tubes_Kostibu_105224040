import { revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ambilSesi } from "@/lib/dal";
import { cakupanKos } from "@/lib/otorisasi";
import { hapusKosMilik } from "@/lib/layanan/kos";
import { bacaId, bacaJson, galatValidasi, problem } from "@/lib/api/problem";
import { skemaKosUbah } from "@/lib/skema";

type Ctx = { params: Promise<{ id: string }> };

const idTidakSah = () =>
  problem(400, "Bad Request", { detail: "id harus bilangan bulat positif." });

const tidakAda = (id: number) =>
  problem(404, "Not Found", { detail: `Kos ${id} tidak ditemukan.` });

const belumMasuk = () =>
  problem(401, "Unauthorized", { detail: "Silakan masuk terlebih dahulu." });

// P2002: nama kos melanggar unique constraint
const namaSudahAda = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// GET /api/v1/kos/{id} (detail katalog publik)
export async function GET(_request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) return idTidakSah();
  const kos = await prisma.kos.findUnique({ where: { id } });
  return kos ? Response.json(kos) : tidakAda(id);
}

// PATCH /api/v1/kos/{id}: ubah sebagian field (wajib sesi & kepemilikan)
export async function PATCH(request: Request, { params }: Ctx) {
  const p = await ambilSesi();
  if (!p) return belumMasuk();

  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const body = await bacaJson(request);
  if (!body.ok) return body.res;

  const hasil = skemaKosUbah.safeParse(body.data);
  if (!hasil.success) return galatValidasi(hasil.error);

  try {
    const diperbarui = await prisma.kos.updateMany({
      where: { id, ...cakupanKos(p) },
      data: hasil.data,
    });
    if (diperbarui.count === 0) return tidakAda(id);

    const kos = await prisma.kos.findUnique({ where: { id } });
    revalidateTag("kos", "max");
    return Response.json(kos);
  } catch (e) {
    if (namaSudahAda(e)) {
      return problem(409, "Conflict", { detail: "Nama kos sudah terdaftar." });
    }
    throw e;
  }
}

// DELETE /api/v1/kos/{id} (wajib sesi & kepemilikan di kueri)
export async function DELETE(_request: Request, { params }: Ctx) {
  const p = await ambilSesi();
  if (!p) return belumMasuk();

  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  // Periksa kepemilikan dulu agar ID milik orang lain selalu dijawab 404
  const kos = await prisma.kos.findFirst({
    where: { id, ...cakupanKos(p) },
    select: { id: true, _count: { select: { ulasan: true } } },
  });
  if (!kos) return tidakAda(id);

  if (kos._count.ulasan > 0) {
    return problem(409, "Conflict", {
      detail: `Kos ${id} masih memiliki ${kos._count.ulasan} ulasan.`,
    });
  }

  if (!(await hapusKosMilik(p, id))) {
    // tidak ada atau milik orang lain: jawaban sama agar ID tidak terkonfirmasi
    return tidakAda(id);
  }

  revalidateTag("kos", "max");
  return new Response(null, { status: 204 });
}

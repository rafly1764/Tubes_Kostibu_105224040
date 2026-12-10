import { revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { bacaId, bacaJson, galatValidasi, problem } from "@/lib/api/problem";
import { skemaKosUbah } from "@/lib/skema";

type Ctx = { params: Promise<{ id: string }> };

const idTidakSah = () =>
  problem(400, "Bad Request", { detail: "id harus bilangan bulat positif." });

const tidakAda = (id: number) =>
  problem(404, "Not Found", { detail: `Kos ${id} tidak ditemukan.` });

// P2025: rekaman yang akan diubah atau dihapus tidak ada
const rekamanTidakAda = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025";

// P2002: nama kos melanggar unique constraint
const namaSudahAda = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// GET /api/v1/kos/{id}
export async function GET(_request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) return idTidakSah();
  const kos = await prisma.kos.findUnique({ where: { id } });
  return kos ? Response.json(kos) : tidakAda(id);
}

// PATCH /api/v1/kos/{id}: ubah sebagian field
export async function PATCH(request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const body = await bacaJson(request);
  if (!body.ok) return body.res;

  const hasil = skemaKosUbah.safeParse(body.data);
  if (!hasil.success) return galatValidasi(hasil.error);

  try {
    const kos = await prisma.kos.update({ where: { id }, data: hasil.data });
    revalidateTag("kos", "max");
    return Response.json(kos);
  } catch (e) {
    if (rekamanTidakAda(e)) return tidakAda(id);
    if (namaSudahAda(e)) {
      return problem(409, "Conflict", { detail: "Nama kos sudah terdaftar." });
    }
    throw e; // galat tak terduga: dicatat di log server, klien menerima 500
  }
}

// DELETE /api/v1/kos/{id}
export async function DELETE(_request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const jumlahUlasan = await prisma.ulasan.count({ where: { kosId: id } });
  if (jumlahUlasan > 0) {
    return problem(409, "Conflict", {
      detail: `Kos ${id} masih memiliki ${jumlahUlasan} ulasan.`,
    });
  }

  try {
    await prisma.kos.delete({ where: { id } });
  } catch (e) {
    if (rekamanTidakAda(e)) return tidakAda(id);
    throw e;
  }

  revalidateTag("kos", "max");
  return new Response(null, { status: 204 });
}

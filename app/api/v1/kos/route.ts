import { revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { bacaJson, galatValidasi, problem } from "@/lib/api/problem";
import { skemaKosBaru, skemaKueriKos } from "@/lib/skema";

// GET /api/v1/kos?halaman=1&batas=10&tipe=Putri
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kueri = skemaKueriKos.safeParse(Object.fromEntries(searchParams));
  if (!kueri.success) {
    return problem(400, "Bad Request", {
      detail: "Parameter kueri tidak valid.",
      errors: z.flattenError(kueri.error).fieldErrors,
    });
  }

  const { halaman, batas, tipe } = kueri.data;
  const where = tipe ? { tipe } : {};
  const [data, total] = await prisma.$transaction([
    prisma.kos.findMany({
      where,
      orderBy: { id: "asc" },
      skip: (halaman - 1) * batas,
      take: batas,
    }),
    prisma.kos.count({ where }),
  ]);

  return Response.json({ data, meta: { halaman, batas, total } });
}

// POST /api/v1/kos
export async function POST(request: Request) {
  const body = await bacaJson(request);
  if (!body.ok) return body.res; // 400: bukan JSON

  const hasil = skemaKosBaru.safeParse(body.data);
  if (!hasil.success) return galatValidasi(hasil.error); // 422

  try {
    const kos = await prisma.kos.create({ data: hasil.data });
    revalidateTag("kos", "max");
    return Response.json(kos, {
      status: 201,
      headers: { Location: `/api/v1/kos/${kos.id}` },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return problem(409, "Conflict", {
        detail: "Nama kos sudah terdaftar.",
      });
    }
    throw e;
  }
}

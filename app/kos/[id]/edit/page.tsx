import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import FormKos from "@/components/FormKos";

async function EditKosDb({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  if (!/^[1-9]\d*$/.test(id)) notFound();

  const kos = await prisma.kos.findUnique({
    where: { id: Number(id) },
  });

  if (!kos) notFound();

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Pembaruan Properti
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Ubah Data Kos: {kos.nama}
          </h1>
        </div>
        <Link
          href={`/kos/${kos.id}`}
          className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
        >
          &larr; Kembali ke Detail
        </Link>
      </div>

      <FormKos kos={kos} />
    </div>
  );
}

export default function HalamanEditKos({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main id="konten" className="max-w-2xl">
      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm font-medium text-slate-500">
            Memuat formulir...
          </div>
        }
      >
        <EditKosDb params={params} />
      </Suspense>
    </main>
  );
}

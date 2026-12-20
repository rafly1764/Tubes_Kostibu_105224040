import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { tandatanganiSertifikatKos } from "@/lib/kripto/tanda-tangan";
import FormUlasan from "@/components/FormUlasan";
import TombolHapusKos from "@/components/TombolHapusKos";
import VerifikasiSertifikatKos from "@/components/VerifikasiSertifikatKos";

const warnaTipe: Record<"Putra" | "Putri" | "Campuran", string> = {
  Putra: "bg-sky-50 text-sky-700 ring-sky-600/20",
  Putri: "bg-rose-50 text-rose-700 ring-rose-600/20",
  Campuran: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

async function DetailKosDb({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  if (!/^[1-9]\d*$/.test(id)) notFound();

  const kos = await prisma.kos.findUnique({
    where: { id: Number(id) },
    include: {
      ulasan: {
        orderBy: { dibuatPada: "desc" },
      },
    },
  });

  if (!kos) notFound();

  let sertifikat = null;
  try {
    sertifikat = tandatanganiSertifikatKos(kos);
  } catch {
    sertifikat = null;
  }

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ring-1 ring-inset ${warnaTipe[kos.tipe]}`}
          >
            Kos {kos.tipe}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
              kos.tersedia
                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                : "bg-amber-50 text-amber-700 ring-amber-600/20"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                kos.tersedia ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {kos.tersedia ? "Tersedia" : "Sementara tidak tersedia"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/kos/${kos.id}/edit`}
            className="rounded-xl border border-emerald-600 px-4 py-2 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
          >
            Ubah
          </Link>
          <TombolHapusKos kosId={kos.id} />
        </div>
      </div>

      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
        {kos.nama}
      </h1>
      {/* AMAN: React meng-escape teks; baris baru diatur oleh CSS */}
      <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-600">
        {kos.deskripsi}
      </p>

      <VerifikasiSertifikatKos sertifikat={sertifikat} />

      <section className="mt-8 border-t border-slate-100 pt-6">
        <h2 className="mb-4 text-xl font-bold text-slate-900">
          Ulasan Penyewa ({kos.ulasan.length})
        </h2>

        {kos.ulasan.length === 0 ? (
          <p className="text-sm text-slate-500">
            Belum ada ulasan untuk kos ini.
          </p>
        ) : (
          <ul className="space-y-3">
            {kos.ulasan.map((u) => (
              <li
                key={u.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {u.namaPenyewa}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    Nilai: {u.nilai}/5
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {u.komentar}
                </p>
              </li>
            ))}
          </ul>
        )}

        <FormUlasan kosId={kos.id} />
      </section>

      <Link
        href="/kos"
        className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
      >
        &larr; Kembali ke Katalog
      </Link>
    </article>
  );
}

export default function HalamanDetailKos({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main id="konten">
      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm font-medium text-slate-500">
            Memuat detail kos...
          </div>
        }
      >
        <DetailKosDb params={params} />
      </Suspense>
    </main>
  );
}

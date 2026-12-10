import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import KartuCuaca from "@/components/KartuCuaca";
import { daftarKosPublik } from "@/lib/layanan/kos";

export const metadata: Metadata = { title: "Katalog | Kosibu" };

const warnaTipe: Record<"Putra" | "Putri" | "Campuran", string> = {
  Putra: "bg-sky-50 text-sky-700 ring-sky-600/20",
  Putri: "bg-rose-50 text-rose-700 ring-rose-600/20",
  Campuran: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

export default async function KatalogKos() {
  const { daftarKos, diambilPada } = await daftarKosPublik();
  const pukul = new Date(diambilPada).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <main id="konten">
      <div className="mb-6 border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Basis Data PostgreSQL
            </span>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Katalog Semua Kos
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Data diambil pukul {pukul} WIB
            </p>
          </div>
          <Link
            href="/tambah"
            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-emerald-700"
          >
            + Tambah Kos
          </Link>
        </div>

        <div className="mt-4">
          <Suspense
            fallback={
              <p className="rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-600">
                Memuat suhu kampus…
              </p>
            }
          >
            <KartuCuaca />
          </Suspense>
        </div>
      </div>

      {daftarKos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-slate-500">Belum ada data kos di basis data.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {daftarKos.map((kos) => (
            <li key={kos.id}>
              <article className="group flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${warnaTipe[kos.tipe]}`}
                  >
                    Kos {kos.tipe}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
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

                <h2 className="mb-2 text-lg font-bold text-slate-900">
                  <Link
                    href={`/kos/${kos.id}`}
                    className="transition-colors group-hover:text-emerald-600"
                  >
                    {kos.nama}
                  </Link>
                </h2>

                <p className="mb-5 grow text-sm leading-relaxed text-slate-600">
                  {kos.deskripsi}
                </p>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <span className="font-medium">{kos._count.ulasan} ulasan</span>
                  <Link
                    href={`/kos/${kos.id}`}
                    className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                  >
                    Lihat detail &rarr;
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

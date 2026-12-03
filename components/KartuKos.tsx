import Link from "next/link";
import type { Kos } from "../lib/data";
import { getRentangHarga } from "../lib/data";

const warnaTipe: Record<Kos["tipe"], string> = {
  putra: "bg-sky-50 text-sky-700 ring-sky-600/20",
  putri: "bg-rose-50 text-rose-700 ring-rose-600/20",
  campur: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

export default function KartuKos({ kos }: { kos: Kos }) {
  const kamarTersedia = kos.daftarKamar.filter((k) => k.tersedia).length;

  return (
    <article className="group flex flex-col h-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs hover:shadow-md hover:border-emerald-300 hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex justify-between items-center gap-2 mb-3.5">
        <span
          className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize ring-1 ring-inset ${warnaTipe[kos.tipe]}`}
        >
          Kos {kos.tipe}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
          <span aria-hidden="true">📍</span> {kos.lokasi}
        </span>
      </div>

      <h3 className="text-lg font-bold text-slate-900 mb-2 leading-snug">
        <Link
          href={`/kos/${kos.id}`}
          className="group-hover:text-emerald-600 transition-colors focus:outline-none"
        >
          {kos.nama}
        </Link>
      </h3>

      <p className="text-sm text-slate-600 leading-relaxed mb-5 grow">
        {kos.deskripsi}
      </p>

      <div className="mb-4">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
            kamarTersedia > 0 ? "text-emerald-700" : "text-rose-600"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              kamarTersedia > 0 ? "bg-emerald-500" : "bg-rose-500"
            }`}
          />
          {kamarTersedia > 0
            ? `${kamarTersedia} tipe kamar tersedia`
            : "Semua kamar penuh"}
        </span>
      </div>

      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Estimasi Sewa
          </p>
          <p className="text-sm font-bold text-emerald-700 mt-0.5">
            {getRentangHarga(kos.daftarKamar)}
          </p>
        </div>
        <Link
          href={`/kos/${kos.id}`}
          aria-label={`Lihat detail ${kos.nama}`}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 group-hover:bg-emerald-600 group-hover:text-white transition-colors"
        >
          &rarr;
        </Link>
      </div>
    </article>
  );
}

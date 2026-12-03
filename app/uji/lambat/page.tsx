import Link from "next/link";
import { connection } from "next/server";

export default async function HalamanLambat() {
  await connection();
  await new Promise((selesai) => setTimeout(selesai, 2000));

  return (
    <main id="konten" className="mx-auto max-w-xl px-4 py-16 w-full">
      <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-xs">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          Berhasil Dimuat
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
          Data uji selesai dimuat
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Simulasi pemuatan data asinkron berdurasi 2 detik telah selesai dengan baik.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
        >
          &larr; Kembali ke Beranda
        </Link>
      </div>
    </main>
  );
}

import Link from "next/link";

export default function KosTidakDitemukan() {
  return (
    <main id="konten" className="py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-12 text-center shadow-xs">
        <span className="inline-flex items-center justify-center rounded-2xl bg-rose-50 px-4 py-1.5 text-sm font-extrabold text-rose-600 ring-1 ring-inset ring-rose-600/20">
          Galat 404
        </span>
        <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          404 - Kos Tidak Ditemukan
        </h1>
        <p className="mt-3 text-slate-600 text-base max-w-md mx-auto leading-relaxed">
          Maaf, ID kos yang Anda cari tidak tersedia atau URL tidak valid.
        </p>
        <Link
          href="/kos"
          className="mt-7 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm text-white font-bold shadow-xs hover:bg-emerald-700 transition-colors"
        >
          <span>&larr;</span> Kembali ke Katalog
        </Link>
      </div>
    </main>
  );
}

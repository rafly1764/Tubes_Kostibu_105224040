import Link from "next/link";
import DaftarKos from "../components/DaftarKos";
import { daftarKos } from "../lib/data";

export default function Beranda() {
  const jumlahKota = new Set(daftarKos.map((k) => k.lokasi)).size;

  return (
    <main id="konten" className="grow mx-auto max-w-6xl px-4 sm:px-6 w-full py-8 sm:py-12">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-700 px-6 py-12 sm:px-12 sm:py-16 text-white shadow-lg mb-12">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-emerald-100 ring-1 ring-inset ring-white/20 backdrop-blur-xs">
            ✨ Platform Agregator Kos Multi-Wilayah
          </span>
          <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Selamat Datang di Kosibu
          </h1>
          <p className="mt-4 text-base sm:text-lg text-emerald-100/90 leading-relaxed">
            Temukan kos idamanmu di Demak, Semarang, Kudus, dan sekitarnya dengan informasi ketersediaan serta harga yang transparan.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/kos"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-emerald-900 shadow-sm hover:bg-emerald-50 transition-colors"
            >
              Jelajahi Katalog
              <span aria-hidden="true">&rarr;</span>
            </Link>
            <Link
              href="/tentang"
              className="inline-flex items-center rounded-xl bg-white/10 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-inset ring-white/25 hover:bg-white/20 transition-colors"
            >
              Tentang Kami
            </Link>
          </div>
        </div>

        <dl className="relative z-10 mt-10 pt-8 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 gap-6 max-w-xl">
          <div>
            <dt className="text-xs font-medium text-emerald-200 uppercase tracking-wider">Properti Pilihan</dt>
            <dd className="mt-1 text-2xl font-extrabold text-white">{daftarKos.length} Kos</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-emerald-200 uppercase tracking-wider">Cakupan Wilayah</dt>
            <dd className="mt-1 text-2xl font-extrabold text-white">{jumlahKota} Kota</dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-xs font-medium text-emerald-200 uppercase tracking-wider">Kategori Hunian</dt>
            <dd className="mt-1 text-2xl font-extrabold text-white">Putra • Putri • Campur</dd>
          </div>
        </dl>
      </div>

      <section aria-labelledby="judul-daftar-kos">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6 pb-4 border-b border-slate-200">
          <div>
            <h2 id="judul-daftar-kos" className="text-2xl font-bold tracking-tight text-slate-900">
              Rekomendasi Kos
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Pilihan hunian terbaik berdasarkan lokasi populer dan kelengkapan fasilitas.
            </p>
          </div>
          <Link
            href="/kos"
            className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 hover:underline shrink-0"
          >
            Lihat semua di Katalog &rarr;
          </Link>
        </div>

        <DaftarKos daftar={daftarKos} />
      </section>
    </main>
  );
}

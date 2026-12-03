import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Tentang | Kosibu" };

const keunggulan = [
  {
    judul: "Informasi Transparan",
    deskripsi:
      "Spesifikasi tipe kamar, rentang harga sewa bulanan, hingga status ketersediaan ditampilkan secara jelas.",
  },
  {
    judul: "Jangkauan Multi-Wilayah",
    deskripsi:
      "Menghubungkan pencari kos di kawasan kampus dan perkantoran dari Demak, Semarang, Kudus, Yogyakarta, Jakarta, hingga Aceh.",
  },
  {
    judul: "Pengelolaan Terpadu",
    deskripsi:
      "Memudahkan pemilik maupun pengelola properti kos dalam memantau ketersediaan kamar secara rapi dan efisien.",
  },
];

export default function HalamanTentang() {
  return (
    <main id="konten" className="mx-auto max-w-5xl w-full px-4 sm:px-6 py-10 sm:py-14">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-12 shadow-xs">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          Profil Platform
        </span>
        <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
          Tentang Kosibu
        </h1>
        <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl">
          Kosibu adalah platform agregator pencarian kos yang memudahkan Anda menemukan tempat tinggal nyaman, aman, dan sesuai anggaran di berbagai wilayah.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {keunggulan.map((item) => (
            <div
              key={item.judul}
              className="rounded-2xl border border-slate-100 bg-slate-50/80 p-5"
            >
              <h2 className="text-base font-bold text-slate-900">{item.judul}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {item.deskripsi}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10 pt-8 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-500">
            Siap mencari kamar kos yang paling cocok dengan kebutuhan Anda?
          </p>
          <Link
            href="/kos"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors shrink-0"
          >
            Lihat Katalog Kos &rarr;
          </Link>
        </div>
      </div>
    </main>
  );
}

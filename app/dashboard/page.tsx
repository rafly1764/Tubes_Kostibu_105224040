import Link from "next/link";
import { daftarKos, getRentangHarga } from "../../lib/data";

export default function DashboardPage() {
  const totalProperti = daftarKos.length;
  const propertiTersedia = daftarKos.filter((kos) =>
    kos.daftarKamar.some((k) => k.tersedia),
  ).length;
  const totalKamarKosong = daftarKos.reduce(
    (acc, kos) => acc + kos.daftarKamar.filter((k) => k.tersedia).length,
    0,
  );

  return (
    <main id="konten" className="grow max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 w-full">
      {/* Header Dasbor */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Panel Pengelola
          </span>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Dasbor Admin Kosibu
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan ketersediaan properti dan rentang harga sewa kos saat ini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/kos"
            className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
          >
            Lihat Katalog
          </Link>
          <Link
            href="/tambah"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors"
          >
            + Tambah Kos Baru
          </Link>
        </div>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Properti
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{totalProperti}</p>
          <p className="mt-1 text-xs text-slate-500">Terdaftar di katalog</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Properti Tersedia
          </p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600">{propertiTersedia}</p>
          <p className="mt-1 text-xs text-slate-500">Memiliki kamar kosong</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Tipe Kamar Kosong
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{totalKamarKosong}</p>
          <p className="mt-1 text-xs text-slate-500">Siap ditempati penyewa</p>
        </div>
      </div>

      {/* Tabel Status Properti */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Status Properti Kos Saat Ini</h2>
          <span className="text-xs font-medium text-slate-500">{totalProperti} entitas</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/80 text-slate-600 text-xs uppercase tracking-wider">
                <th className="py-3.5 px-6 font-semibold border-b border-slate-200">Nama Properti</th>
                <th className="py-3.5 px-6 font-semibold border-b border-slate-200">Kategori</th>
                <th className="py-3.5 px-6 font-semibold border-b border-slate-200">Lokasi</th>
                <th className="py-3.5 px-6 font-semibold border-b border-slate-200">Rentang Harga</th>
                <th className="py-3.5 px-6 font-semibold border-b border-slate-200">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {daftarKos.map((kos) => {
                const adaKamarKosong = kos.daftarKamar.some((k) => k.tersedia);

                return (
                  <tr key={kos.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-900">{kos.nama}</td>
                    <td className="py-4 px-6 capitalize text-slate-600">Kos {kos.tipe}</td>
                    <td className="py-4 px-6 text-slate-600">📍 {kos.lokasi}</td>
                    <td className="py-4 px-6 font-medium text-slate-700">
                      {getRentangHarga(kos.daftarKamar)}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-bold ring-1 ring-inset ${
                          adaKamarKosong
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                            : "bg-rose-50 text-rose-700 ring-rose-600/20"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            adaKamarKosong ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        />
                        {adaKamarKosong ? "Ada Kamar" : "Penuh"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}

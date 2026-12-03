"use client";

import { useActionState } from "react";
import Link from "next/link";
import { tambahKos } from "../actions";

export default function HalamanTambahKos() {
  const [state, formAction, pending] = useActionState(tambahKos, {});

  return (
    <main id="konten" className="grow max-w-xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-12">
      <div className="bg-white p-8 border border-slate-200 rounded-2xl shadow-xs">
        <div className="mb-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 mb-3"
          >
            &larr; Kembali ke Dasbor
          </Link>
          <span className="block text-xs font-bold uppercase tracking-wider text-emerald-600">
            Manajemen Data Kos
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Tambah Properti Kos Baru
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Daftarkan kos baru ke basis data PostgreSQL dengan validasi server.
          </p>
        </div>

        {/* Pesan eror umum (seperti P2002 nama kembar) */}
        {state?.pesan && (
          <div
            role="alert"
            className="p-3.5 mb-6 text-rose-700 bg-rose-50 border border-rose-200 rounded-xl text-sm font-medium"
          >
            {state.pesan}
          </div>
        )}

        <form action={formAction} className="space-y-5">
          {/* Input Nama Kos */}
          <div>
            <label htmlFor="nama" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Nama Properti
            </label>
            <input
              type="text"
              id="nama"
              name="nama"
              className={`w-full border px-3.5 py-2.5 text-sm rounded-xl focus:outline-none focus:ring-4 transition-all ${
                state?.galat?.nama
                  ? "border-rose-400 bg-rose-50/50 focus:ring-rose-500/15"
                  : "border-slate-200 bg-white focus:border-emerald-500 focus:ring-emerald-500/15"
              }`}
              placeholder="Contoh: Kos Mawar Indah"
            />
            {state?.galat?.nama && (
              <p className="text-rose-600 text-xs mt-1.5 font-medium">{state.galat.nama[0]}</p>
            )}
          </div>

          {/* Input Tipe Kos */}
          <div>
            <label htmlFor="tipe" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Tipe Kos
            </label>
            <select
              id="tipe"
              name="tipe"
              className={`w-full border px-3.5 py-2.5 text-sm rounded-xl focus:outline-none focus:ring-4 transition-all ${
                state?.galat?.tipe
                  ? "border-rose-400 bg-rose-50/50 focus:ring-rose-500/15"
                  : "border-slate-200 bg-white focus:border-emerald-500 focus:ring-emerald-500/15"
              }`}
            >
              <option value="">-- Pilih Tipe --</option>
              <option value="Putra">Putra</option>
              <option value="Putri">Putri</option>
              <option value="Campuran">Campuran</option>
            </select>
            {state?.galat?.tipe && (
              <p className="text-rose-600 text-xs mt-1.5 font-medium">{state.galat.tipe[0]}</p>
            )}
          </div>

          {/* Input Deskripsi */}
          <div>
            <label htmlFor="deskripsi" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Deskripsi Kos
            </label>
            <textarea
              id="deskripsi"
              name="deskripsi"
              rows={4}
              className={`w-full border px-3.5 py-2.5 text-sm rounded-xl focus:outline-none focus:ring-4 transition-all ${
                state?.galat?.deskripsi
                  ? "border-rose-400 bg-rose-50/50 focus:ring-rose-500/15"
                  : "border-slate-200 bg-white focus:border-emerald-500 focus:ring-emerald-500/15"
              }`}
              placeholder="Tuliskan fasilitas atau deskripsi singkat..."
            />
            {state?.galat?.deskripsi && (
              <p className="text-rose-600 text-xs mt-1.5 font-medium">
                {state.galat.deskripsi[0]}
              </p>
            )}
          </div>

          {/* Tombol Aksi */}
          <div className="flex items-center gap-3 pt-4 border-t border-slate-100 mt-2">
            <button
              type="submit"
              disabled={pending}
              className="bg-emerald-600 text-white px-6 py-2.5 text-sm rounded-xl hover:bg-emerald-700 font-bold disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
            >
              {pending ? "Menyimpan Data..." : "Simpan Kos"}
            </button>

            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50 font-semibold transition-colors"
            >
              Batal
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}

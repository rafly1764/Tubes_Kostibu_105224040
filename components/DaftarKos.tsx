"use client"; // Wajib ditambahkan karena kita menggunakan interaksi ketikan (useState)

import { useState } from "react";
import KartuKos from "./KartuKos";
import type { Kos } from "../lib/data";

export default function DaftarKos({ daftar }: { daftar: Kos[] }) {
  // State untuk menyimpan teks yang diketik pengguna
  const [kataKunci, setKataKunci] = useState("");

  // Logika menyaring data kos berdasarkan lokasi atau nama
  const hasilPencarian = daftar.filter((kos) => {
    const teksPencarian = kataKunci.toLowerCase();
    return (
      kos.lokasi.toLowerCase().includes(teksPencarian) ||
      kos.nama.toLowerCase().includes(teksPencarian)
    );
  });

  return (
    <div>
      {/* Kolom Pencarian Asli yang Terhubung ke Data */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <label htmlFor="cari-kos" className="sr-only">
            Cari lokasi atau nama kos
          </label>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-5 w-5"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                clipRule="evenodd"
              />
            </svg>
          </span>
          <input
            id="cari-kos"
            type="text"
            placeholder="Cari kota atau nama kos (misal: Demak, Jakarta)..."
            value={kataKunci}
            onChange={(e) => setKataKunci(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 focus:outline-none transition-all"
          />
          {kataKunci && (
            <button
              type="button"
              onClick={() => setKataKunci("")}
              aria-label="Hapus pencarian"
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          )}
        </div>

        <p className="text-xs font-medium text-slate-500">
          Menampilkan <span className="font-bold text-slate-800">{hasilPencarian.length}</span> dari{" "}
          <span className="font-bold text-slate-800">{daftar.length}</span> kos
        </p>
      </div>

      {/* Menampilkan Peringatan Jika Kos Tidak Ditemukan */}
      {hasilPencarian.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-xs">
          <p className="text-base font-semibold text-slate-700">
            Kos tidak ditemukan
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Waduh, kos di area <span className="font-bold text-slate-800">&quot;{kataKunci}&quot;</span> belum tersedia.
          </p>
          <button
            type="button"
            onClick={() => setKataKunci("")}
            className="mt-4 inline-flex items-center rounded-lg bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
          >
            Reset pencarian
          </button>
        </div>
      ) : (
        // Menampilkan Daftar Kartu Kos yang Sudah Disaring
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {hasilPencarian.map((kos) => (
            <li key={kos.id}>
              <KartuKos kos={kos} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

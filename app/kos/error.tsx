"use client"; // batas galat wajib Client Component

import { useEffect } from "react";

export default function GalatKatalog({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("galat katalog", error.digest);
  }, [error]);

  return (
    <main
      role="alert"
      className="rounded-2xl border border-rose-200 bg-white p-8 shadow-xs"
    >
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
        Katalog gagal dimuat
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Periksa koneksi Anda, lalu coba lagi.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 cursor-pointer"
      >
        Coba lagi
      </button>
    </main>
  );
}

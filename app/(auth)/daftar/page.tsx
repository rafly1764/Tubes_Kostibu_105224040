import type { Metadata } from "next";
import Link from "next/link";
import { FormDaftar } from "./form-daftar";

export const metadata: Metadata = { title: "Daftar | Kosibu" };

export default function HalamanDaftar() {
  return (
    <main
      id="konten"
      className="flex grow items-center justify-center px-4 py-12 sm:py-16"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 shadow-sm sm:p-10">
        <div className="mb-6">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Pendaftaran Akun
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Buat Akun Kosibu
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Daftar untuk menambahkan dan mengelola data kos milik Anda.
          </p>
        </div>

        <FormDaftar />

        <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
          Sudah punya akun?{" "}
          <Link
            href="/masuk"
            className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { sesiWajib } from "@/lib/dal";
import { daftarKosMilik } from "@/lib/layanan/kos";
import { daftarRegistriKunciPublik } from "@/lib/kripto/manajemen-kunci";
import PanelManajemenKunci from "@/components/PanelManajemenKunci";
import { FormHapusKos } from "./form-hapus-kos";

export const metadata: Metadata = { title: "Dasbor Kos Saya | Kosibu" };

export default function HalamanDasbor() {
  return (
    <main
      id="konten"
      className="mx-auto w-full max-w-6xl grow px-4 py-8 sm:px-6 sm:py-10"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Area Terproteksi
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Kos Saya
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola properti kos dalam cakupan kepemilikan akun Anda.
          </p>
        </div>

        <Link
          href="/tambah"
          className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-emerald-700"
        >
          + Tambah Kos
        </Link>
      </div>

      <Suspense
        fallback={
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            Memuat daftar kos Anda...
          </p>
        }
      >
        <DaftarMilik />
      </Suspense>
    </main>
  );
}

async function DaftarMilik() {
  const p = await sesiWajib(); // tanpa sesi: alihkan ke /masuk
  const daftarKos = await daftarKosMilik(p); // ADMIN melihat semua kos
  let kunciPublik: ReturnType<typeof daftarRegistriKunciPublik> = [];
  if (p.peran === "ADMIN") {
    try {
      kunciPublik = daftarRegistriKunciPublik();
    } catch {
      kunciPublik = [];
    }
  }

  if (daftarKos.length === 0) {
    return (
      <div>
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-500">
            Belum ada data kos yang Anda kelola.
          </p>
        </div>
        {p.peran === "ADMIN" && <PanelManajemenKunci kunciAwal={kunciPublik} />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-slate-500">
        Masuk sebagai peran <strong className="text-slate-700">{p.peran}</strong>{" "}
        &middot; Menampilkan {daftarKos.length} properti kos.
      </p>
      <ul className="space-y-3">
        {daftarKos.map((kos) => (
          <li
            key={kos.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/kos/${kos.id}`}
                  className="font-bold text-slate-900 hover:text-emerald-700 hover:underline"
                >
                  {kos.nama}
                </Link>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  Kos {kos.tipe}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{kos.deskripsi}</p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/kos/${kos.id}/edit`}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Ubah
              </Link>
              <FormHapusKos id={kos.id} />
            </div>
          </li>
        ))}
      </ul>
      {p.peran === "ADMIN" && <PanelManajemenKunci kunciAwal={kunciPublik} />}
    </div>
  );
}

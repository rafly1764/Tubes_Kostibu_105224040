import { ambilCuaca } from "@/lib/eksternal/cuaca";

// Server Component: berjalan saat permintaan, tidak di-cache
export default async function KartuCuaca() {
  const cuaca = await ambilCuaca();

  if (!cuaca) {
    return (
      <p
        role="status"
        className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm font-medium text-amber-900"
      >
        Data suhu kampus belum tersedia. Katalog tetap dapat digunakan.
      </p>
    );
  }

  return (
    <p className="rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-700 shadow-2xs">
      Suhu di sekitar kampus:{" "}
      <strong className="font-bold text-slate-900">{cuaca.suhuC} °C</strong>{" "}
      (data pukul {cuaca.waktu.slice(11)} WIB, sumber Open-Meteo)
    </p>
  );
}

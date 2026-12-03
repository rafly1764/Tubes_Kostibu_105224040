import KolomCatatan from "../../components/KolomCatatan";

export default function LayoutKos({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-6xl w-full px-4 sm:px-6 py-8 sm:py-10 lg:grid lg:grid-cols-[17.5rem_1fr] lg:gap-8 items-start">
      {/* Panel samping (Sidebar) yang berisi Kolom Catatan */}
      <aside
        aria-label="Panel Kos"
        className="mb-6 lg:mb-0 lg:sticky lg:top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div>
          <p className="text-base font-bold text-slate-900">Panel Samping</p>
          <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
            Catatan di panel ini tetap tersimpan saat Anda berpindah halaman kos.
          </p>
        </div>
        <KolomCatatan label="Catatan Kriteria Idaman:" />
      </aside>

      {/* Area utama untuk menampilkan daftar kartu kos */}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

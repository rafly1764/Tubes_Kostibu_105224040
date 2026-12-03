export default function MemuatUji() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div
        role="status"
        className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs"
      >
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600 mb-4" />
        <p className="text-emerald-700 font-bold text-base">Memuat data uji...</p>
        <p className="mt-1 text-xs text-slate-500">Mohon tunggu sebentar, sedang menghubungi peladen.</p>
      </div>
    </div>
  );
}

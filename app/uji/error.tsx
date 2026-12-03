"use client";

export default function GalatUji({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div
        role="alert"
        className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-6 sm:p-8 shadow-xs"
      >
        <span className="inline-flex items-center rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">
          Terjadi Kendala
        </span>
        <p className="text-lg font-extrabold text-rose-800">Data uji gagal dimuat.</p>
        <p className="text-sm text-rose-700">Pesan: {error.message}</p>
        {error.digest && (
          <p className="text-xs font-mono text-rose-600">Kode: {error.digest}</p>
        )}
        <div className="pt-2">
          <button
            onClick={() => retry()}
            className="rounded-xl bg-rose-600 text-white px-4 py-2 text-sm font-bold shadow-xs hover:bg-rose-700 transition-colors cursor-pointer"
          >
            Coba lagi
          </button>
        </div>
      </div>
    </div>
  );
}

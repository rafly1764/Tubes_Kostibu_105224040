export default function MemuatKatalog() {
  return (
    <main aria-busy="true">
      <p className="sr-only">Memuat katalog…</p>

      <div className="mb-6 border-b border-slate-200 pb-5">
        <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
        <div className="mt-2 h-9 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="mt-2 h-4 w-48 animate-pulse rounded bg-slate-200" />
        <div className="mt-4 h-12 w-full animate-pulse rounded-xl bg-slate-100" />
      </div>

      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <li
            key={n}
            className="h-52 animate-pulse rounded-2xl border border-slate-200/80 bg-slate-100"
          />
        ))}
      </ul>
    </main>
  );
}

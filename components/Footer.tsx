import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <p className="text-lg font-extrabold text-white tracking-tight">Kosibu</p>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Platform agregator kos multi-wilayah untuk membantu Anda menemukan hunian nyaman, aman, dan sesuai anggaran.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Navigasi
            </p>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-emerald-400 transition-colors">
                  Beranda
                </Link>
              </li>
              <li>
                <Link href="/kos" className="hover:text-emerald-400 transition-colors">
                  Katalog Kos
                </Link>
              </li>
              <li>
                <Link href="/tentang" className="hover:text-emerald-400 transition-colors">
                  Tentang Kosibu
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Pengelola
            </p>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/login" className="hover:text-emerald-400 transition-colors">
                  Login Admin
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-emerald-400 transition-colors">
                  Dasbor Properti
                </Link>
              </li>
              <li>
                <Link href="/tambah" className="hover:text-emerald-400 transition-colors">
                  Tambah Data Kos
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-slate-500">
          <p>© 2026 Kosibu. Seluruh hak cipta dilindungi.</p>
          <p>Hunian Nyaman, Aman &amp; Strategis di Indonesia.</p>
        </div>
      </div>
    </footer>
  );
}

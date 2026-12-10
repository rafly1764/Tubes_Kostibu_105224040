import Link from "next/link";

interface Tautan {
  href: string;
  label: string;
}

interface HeaderProps {
  namaProduk?: string;
  tautan?: Tautan[];
}

export default function Header({ namaProduk = "Kosibu", tautan = [] }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap justify-between items-center gap-3">
        <Link href="/" className="inline-flex items-center gap-2.5 group">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs group-hover:bg-emerald-700 transition-colors">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              <path d="M9 21v-6h6v6" />
            </svg>
          </span>
          <span className="text-xl font-extrabold tracking-tight text-slate-900 group-hover:text-emerald-600 transition-colors">
            {namaProduk}
          </span>
        </Link>

        <nav aria-label="Navigasi Utama" className="flex flex-wrap items-center gap-1 sm:gap-2">
          {tautan.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/80 transition-colors"
            >
              {t.label}
            </Link>
          ))}

          <Link
            href="/login"
            className="ml-1 sm:ml-2 inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-sm rounded-xl font-semibold shadow-xs hover:bg-emerald-700 active:scale-[0.99] transition-all"
          >
            <span>Login Admin</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}

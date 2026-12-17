import Link from "next/link";
import { Suspense } from "react";
import { ambilSesi } from "@/lib/dal";
import { TombolKeluar } from "./TombolKeluar";

interface Tautan {
  href: string;
  label: string;
}

interface HeaderProps {
  namaProduk?: string;
  tautan?: Tautan[];
}

async function NavigasiSesi() {
  const sesi = await ambilSesi();

  if (sesi) {
    return (
      <div className="ml-1 flex items-center gap-2 sm:ml-2">
        <Link
          href="/dasbor"
          className="rounded-xl bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 transition-colors hover:bg-emerald-100"
        >
          Dasbor ({sesi.peran})
        </Link>
        <TombolKeluar />
      </div>
    );
  }

  return (
    <div className="ml-1 flex items-center gap-2 sm:ml-2">
      <Link
        href="/daftar"
        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
      >
        Daftar
      </Link>
      <Link
        href="/masuk"
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-[0.99]"
      >
        <span>Masuk</span>
      </Link>
    </div>
  );
}

export default function Header({
  namaProduk = "Kosibu",
  tautan = [],
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <Link href="/" className="group inline-flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs transition-colors group-hover:bg-emerald-700">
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
          <span className="text-xl font-extrabold tracking-tight text-slate-900 transition-colors group-hover:text-emerald-600">
            {namaProduk}
          </span>
        </Link>

        <nav
          aria-label="Navigasi Utama"
          className="flex flex-wrap items-center gap-1 sm:gap-2"
        >
          {tautan.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-emerald-50/80 hover:text-emerald-700"
            >
              {t.label}
            </Link>
          ))}

          <Suspense
            fallback={
              <Link
                href="/masuk"
                className="ml-1 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs sm:ml-2"
              >
                <span>Masuk</span>
              </Link>
            }
          >
            <NavigasiSesi />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

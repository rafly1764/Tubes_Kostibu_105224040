import Link from "next/link";
import FormLogin from "../../components/FormLogin";

export default function LoginPage() {
  return (
    <main id="konten" className="grow flex items-center justify-center px-4 py-12 sm:py-16">
      <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-sm border border-slate-200/90 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-600/20">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
              aria-hidden="true"
            >
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Admin Kosibu
          </h1>
          <p className="text-sm text-slate-500 mt-1.5">
            Silakan masuk untuk mengelola properti dan kamar kos
          </p>
        </div>

        <FormLogin />

        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-slate-500 hover:text-emerald-600 transition-colors"
          >
            &larr; Kembali ke halaman utama
          </Link>
        </div>
      </div>
    </main>
  );
}

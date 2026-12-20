"use client";

import { useState } from "react";

type KunciPublikItem = {
  kid: string;
  algoritma: "Ed25519";
  fingerprint: string;
  status: "ACTIVE" | "RETIRED_VERIFY_ONLY" | "COMPROMISED";
  dibuatPada: string;
  dirotasiPada: string | null;
  dicabutPada: string | null;
  alasanCabut: string | null;
};

const warnaStatus: Record<KunciPublikItem["status"], string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800",
  RETIRED_VERIFY_ONLY: "bg-amber-100 text-amber-800",
  COMPROMISED: "bg-rose-100 text-rose-800",
};

export default function PanelManajemenKunci({
  kunciAwal,
}: {
  kunciAwal: KunciPublikItem[];
}) {
  const [daftar, setDaftar] = useState<KunciPublikItem[]>(kunciAwal);
  const [pesan, setPesan] = useState<string>("");
  const [sedangProses, setSedangProses] = useState(false);

  async function segarkanDaftar() {
    const res = await fetch("/api/v1/kripto/kunci-publik", {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      setDaftar(json.data ?? []);
    }
  }

  async function handleRotasi() {
    setSedangProses(true);
    setPesan("");
    try {
      const res = await fetch("/api/v1/kripto/kunci/rotasi", {
        method: "POST",
      });
      const json = await res.json();
      setPesan(json.pesan ?? json.detail ?? "Rotasi selesai.");
      await segarkanDaftar();
    } finally {
      setSedangProses(false);
    }
  }

  async function handleKompromi(kid: string) {
    setSedangProses(true);
    setPesan("");
    try {
      const res = await fetch("/api/v1/kripto/kunci/kompromi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kid,
          alasan: "Pencabutan darurat oleh ADMIN karena indikasi kompromi kunci",
        }),
      });
      const json = await res.json();
      setPesan(json.pesan ?? json.detail ?? "Pencabutan selesai.");
      await segarkanDaftar();
    } finally {
      setSedangProses(false);
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Khusus ADMIN · Manajemen Kunci Kriptografi
          </span>
          <h2 className="mt-1 text-lg font-extrabold text-slate-900">
            Registri Kunci Publik Ed25519
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Kunci privat disimpan terbungkus AES-256-GCM + HKDF-SHA256 di sisi
            server dan tidak pernah dikirim ke klien.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRotasi}
          disabled={sedangProses}
          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
        >
          Rotasi Kunci Aktif
        </button>
      </div>

      {pesan && (
        <p
          role="status"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
        >
          {pesan}
        </p>
      )}

      <ul className="mt-4 space-y-2.5">
        {daftar.map((k) => (
          <li
            key={k.kid}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-slate-900">
                  {k.kid}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${warnaStatus[k.status]}`}
                >
                  {k.status}
                </span>
              </div>
              <p className="break-all font-mono text-[11px] text-slate-600">
                Fingerprint: {k.fingerprint}
              </p>
              {k.alasanCabut && (
                <p className="text-[11px] text-rose-700">
                  Alasan cabut: {k.alasanCabut}
                </p>
              )}
            </div>

            {k.status !== "COMPROMISED" && (
              <button
                type="button"
                onClick={() => handleKompromi(k.kid)}
                disabled={sedangProses}
                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-60"
              >
                Cabut (Kompromi)
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

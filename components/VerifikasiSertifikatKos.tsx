"use client";

import { useState } from "react";

type SertifikatRingkas = {
  algoritma: "Ed25519";
  kid: string;
  fingerprint: string;
  payload: {
    versi: 1;
    kosId: number;
    nama: string;
    tipe: "Putra" | "Putri" | "Campuran";
    deskripsi: string;
    tersedia: boolean;
    pemilikId: string | null;
    dibuatPada: string;
    diterbitkanPada: string;
    kid: string;
    fingerprint: string;
  };
  signature: string;
};

type StatusUji =
  | { jenis: "idle" }
  | { jenis: "loading" }
  | { jenis: "sukses"; detail: string; statusKunci?: string }
  | { jenis: "ditolak"; detail: string; alasan?: string };

export default function VerifikasiSertifikatKos({
  sertifikat,
}: {
  sertifikat: SertifikatRingkas | null;
}) {
  const [statusUji, setStatusUji] = useState<StatusUji>({ jenis: "idle" });

  if (!sertifikat) {
    return (
      <section className="mt-6 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-800">
        Sertifikat digital Ed25519 sementara belum tersedia untuk kos ini.
      </section>
    );
  }

  async function kirimVerifikasi(dipalsukan: boolean) {
    if (!sertifikat) return;
    setStatusUji({ jenis: "loading" });

    const bahan = dipalsukan
      ? {
          ...sertifikat,
          payload: {
            ...sertifikat.payload,
            nama: `${sertifikat.payload.nama} (Palsu)`,
            tersedia: !sertifikat.payload.tersedia,
          },
        }
      : sertifikat;

    try {
      const res = await fetch(
        `/api/v1/kos/${sertifikat.payload.kosId}/sertifikat/verifikasi`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bahan),
        },
      );
      const data = await res.json();
      if (res.ok && data.valid) {
        setStatusUji({
          jenis: "sukses",
          detail: data.detail,
          statusKunci: data.statusKunci,
        });
      } else {
        setStatusUji({
          jenis: "ditolak",
          detail: data.detail ?? "Verifikasi tanda tangan ditolak.",
          alasan: data.alasan,
        });
      }
    } catch {
      setStatusUji({
        jenis: "ditolak",
        detail: "Gagal menghubungi layanan verifikasi sertifikat.",
      });
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Sertifikat Keaslian Data Kos ({sertifikat.algoritma})
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Ditandatangani secara kriptografis oleh server Kosibu untuk mencegah
            pemalsuan rincian iklan kos.
          </p>
        </div>
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
          RFC 8032 · Ed25519
        </span>
      </div>

      <dl className="mt-4 grid gap-2 rounded-xl border border-slate-200/80 bg-white p-3.5 text-xs sm:grid-cols-2">
        <div>
          <dt className="font-semibold text-slate-500">Key ID (kid)</dt>
          <dd className="mt-0.5 break-all font-mono text-slate-800">
            {sertifikat.kid}
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-500">
            Sidik Jari Kunci Publik (SHA-256)
          </dt>
          <dd className="mt-0.5 break-all font-mono text-slate-800">
            {sertifikat.fingerprint}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => kirimVerifikasi(false)}
          disabled={statusUji.jenis === "loading"}
          className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
        >
          Verifikasi Sertifikat Asli
        </button>
        <button
          type="button"
          onClick={() => kirimVerifikasi(true)}
          disabled={statusUji.jenis === "loading"}
          className="rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-60"
        >
          Simulasi Pemalsuan Data (Tamper)
        </button>
      </div>

      {statusUji.jenis === "sukses" && (
        <p
          role="status"
          className="mt-3 rounded-xl border border-emerald-300 bg-emerald-100/70 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
        >
          <strong>TERVERIFIKASI:</strong> {statusUji.detail}
          {statusUji.statusKunci ? ` (Status kunci: ${statusUji.statusKunci})` : ""}
        </p>
      )}

      {statusUji.jenis === "ditolak" && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
        >
          <strong>DITOLAK (Fail-Closed):</strong> {statusUji.detail}
          {statusUji.alasan ? ` [${statusUji.alasan}]` : ""}
        </p>
      )}
    </section>
  );
}

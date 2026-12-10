"use client";

import { useId, useState } from "react";

export default function KolomCatatan({ label }: { label: string }) {
  const id = useId();
  const [catatan, setCatatan] = useState("");

  return (
    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-sm">
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-emerald-900">
        {label}
      </label>
      <input
        id={id}
        value={catatan}
        onChange={(e) => setCatatan(e.target.value)}
        placeholder="Catat di sini (misal: Harus AC)..."
        className="mt-2 block w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs focus:border-emerald-500 focus:ring-3 focus:ring-emerald-500/15 focus:outline-none transition-all"
      />
    </div>
  );
}

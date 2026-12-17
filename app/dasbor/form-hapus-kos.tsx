"use client";

import { useActionState } from "react";
import { hapusKos } from "./actions";

export function FormHapusKos({ id }: { id: number }) {
  const [status, aksi, pending] = useActionState(hapusKos, {});

  return (
    <form action={aksi} className="flex items-center gap-2">
      {/* nilai id dapat diubah pengguna; server tetap memeriksa pemilik */}
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
      >
        {pending ? "Menghapus..." : "Hapus"}
      </button>
      <span aria-live="polite" className="text-xs font-medium text-slate-600">
        {status.pesan}
      </span>
    </form>
  );
}

import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { problem } from "@/lib/api/problem";
import { rotasiKunciPenandaTangan } from "@/lib/kripto/manajemen-kunci";

// POST /api/v1/kripto/kunci/rotasi — rotasi kunci Ed25519 terjadwal khusus ADMIN
export async function POST() {
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", {
      detail: "Silakan masuk terlebih dahulu.",
    });
  }
  if (!boleh(p, "kripto:kelola-kunci")) {
    return problem(403, "Forbidden", {
      detail: "Hanya ADMIN yang berwenang melakukan rotasi kunci.",
    });
  }

  try {
    const hasil = rotasiKunciPenandaTangan(p.id);
    return Response.json(
      {
        pesan:
          "Rotasi kunci Ed25519 berhasil. Kunci lama masuk masa verifikasi-saja (RETIRED_VERIFY_ONLY).",
        ...hasil,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return problem(503, "Service Unavailable", {
      detail: "Rotasi kunci gagal diproses oleh server.",
    });
  }
}

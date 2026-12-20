import { z } from "zod";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { bacaJson, galatValidasi, problem } from "@/lib/api/problem";
import { tanganiKompromiKunci } from "@/lib/kripto/manajemen-kunci";

const skemaKompromi = z.strictObject({
  kid: z.string().trim().min(5, "Key ID (kid) wajib diisi.").max(120),
  alasan: z
    .string()
    .trim()
    .min(5, "Alasan pencabutan minimal 5 karakter.")
    .max(200),
});

// POST /api/v1/kripto/kunci/kompromi — cabut kunci terkompromi dan terbitkan kunci pengganti (khusus ADMIN)
export async function POST(request: Request) {
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", {
      detail: "Silakan masuk terlebih dahulu.",
    });
  }
  if (!boleh(p, "kripto:kelola-kunci")) {
    return problem(403, "Forbidden", {
      detail: "Hanya ADMIN yang berwenang menangani kompromi kunci.",
    });
  }

  const body = await bacaJson(request);
  if (!body.ok) return body.res;

  const parsed = skemaKompromi.safeParse(body.data);
  if (!parsed.success) return galatValidasi(parsed.error);

  const hasil = tanganiKompromiKunci(
    parsed.data.kid,
    p.id,
    parsed.data.alasan,
  );
  if (!hasil) {
    return problem(404, "Not Found", {
      detail: `Kunci dengan kid '${parsed.data.kid}' tidak ditemukan.`,
    });
  }

  return Response.json(
    {
      pesan:
        "Kunci telah dicabut sebagai COMPROMISED dan kunci pengganti aktif telah diterbitkan.",
      ...hasil,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

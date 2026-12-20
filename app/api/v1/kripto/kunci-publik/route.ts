import { problem } from "@/lib/api/problem";
import { daftarRegistriKunciPublik } from "@/lib/kripto/manajemen-kunci";

// GET /api/v1/kripto/kunci-publik — registri kunci publik Ed25519 + sidik jari SHA-256
export async function GET() {
  try {
    const data = daftarRegistriKunciPublik();
    return Response.json(
      { data },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return problem(503, "Service Unavailable", {
      detail: "Registri kunci publik tidak tersedia.",
    });
  }
}

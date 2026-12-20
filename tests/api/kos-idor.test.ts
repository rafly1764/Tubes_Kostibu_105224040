import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { kos: { updateMany: vi.fn() } },
}));

import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { PATCH } from "@/app/api/v1/kos/[id]/route";

const ubah = (id: string) =>
  PATCH(
    new Request(`http://localhost/api/v1/kos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama: "Kos Baru Uji" }),
    }),
    { params: Promise.resolve({ id }) },
  );

describe("PATCH /api/v1/kos/[id] (IDOR & Cakupan Admin)", () => {
  it("tanpa sesi menghasilkan 401", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    expect((await ubah("1")).status).toBe(401);
  });

  it("Budi (PENGGUNA) tidak dapat mengubah kos milik Ani (IDOR)", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-budi", peran: "PENGGUNA" });
    vi.mocked(prisma.kos.updateMany).mockResolvedValue({ count: 0 });
    expect((await ubah("1")).status).toBe(404);
    expect(prisma.kos.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1, pemilikId: "u-budi" } }),
    );
  });

  it("ADMIN dapat mengubah kos milik Ani tanpa pembatasan pemilikId", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-admin", peran: "ADMIN" });
    vi.mocked(prisma.kos.updateMany).mockResolvedValue({ count: 1 });
    expect((await ubah("1")).status).toBe(200);
    expect(prisma.kos.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1 } }),
    );
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn().mockResolvedValue({ id: "uji-admin", peran: "ADMIN" }),
}));

import { revalidateTag } from "next/cache";
import { ambilSesi } from "@/lib/dal";
import { DELETE, GET, PATCH } from "@/app/api/v1/kos/[id]/route";
import { GET as GET_ULASAN } from "@/app/api/v1/kos/[id]/ulasan/route";
import { prisma } from "@/lib/prisma";

const req = (id: string, init?: RequestInit) =>
  new Request(`http://localhost/api/v1/kos/${id}`, init);
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = (body: unknown): RequestInit => ({
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

let id = "";

beforeEach(async () => {
  if (!/(_uji|produk_test)/.test(process.env.DATABASE_URL ?? "")) {
    throw new Error("Pengujian wajib memakai basis data uji (produk_uji).");
  }
  await prisma.ulasan.deleteMany();
  await prisma.kos.deleteMany();
  vi.mocked(ambilSesi).mockResolvedValue({ id: "uji-admin", peran: "ADMIN" });
  const kos = await prisma.kos.create({
    data: {
      nama: "Kos Kenanga Uji",
      tipe: "Putra",
      deskripsi: "Data uji sintetis rute dinamis.",
      tersedia: true,
    },
  });
  id = String(kos.id);
});

describe("/api/v1/kos/{id}", () => {
  it("GET 200 untuk kos yang ada", async () => {
    const res = await GET(req(id), ctx(id));
    expect(res.status).toBe(200);
    expect((await res.json()).nama).toBe("Kos Kenanga Uji");
  });

  it("GET 400 untuk id bukan bilangan bulat positif", async () => {
    const res = await GET(req("abc"), ctx("abc"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
  });

  it("GET 404 untuk kos yang tidak ada", async () => {
    const res = await GET(req("999999"), ctx("999999"));
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
  });

  it("PATCH 200 mengubah sebagian field dan menandai cache basi", async () => {
    const res = await PATCH(req(id, json({ tersedia: false })), ctx(id));
    expect(res.status).toBe(200);
    expect((await res.json()).tersedia).toBe(false);
    expect(revalidateTag).toHaveBeenCalledWith("kos", "max");
  });

  it("PATCH 422 untuk nama kosong", async () => {
    const res = await PATCH(req(id, json({ nama: "" })), ctx(id));
    expect(res.status).toBe(422);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("PATCH 404 untuk kos yang tidak ada", async () => {
    const res = await PATCH(
      req("999999", json({ tersedia: false })),
      ctx("999999"),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE 204 menandai cache basi, lalu GET 404", async () => {
    const res = await DELETE(req(id, { method: "DELETE" }), ctx(id));
    expect(res.status).toBe(204);
    expect(revalidateTag).toHaveBeenCalledWith("kos", "max");
    expect((await GET(req(id), ctx(id))).status).toBe(404);
  });

  it("DELETE 404 untuk kos yang tidak ada", async () => {
    const res = await DELETE(req("999999", { method: "DELETE" }), ctx("999999"));
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE 409 bila kos masih memiliki ulasan", async () => {
    await prisma.ulasan.create({
      data: {
        kosId: Number(id),
        namaPenyewa: "Rina Uji",
        nilai: 5,
        komentar: "Kamar bersih dan tenang.",
      },
    });
    const res = await DELETE(req(id, { method: "DELETE" }), ctx(id));
    expect(res.status).toBe(409);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("/api/v1/kos/{id}/ulasan", () => {
  it("GET 200 mengembalikan daftar ulasan kos yang ada", async () => {
    await prisma.ulasan.create({
      data: {
        kosId: Number(id),
        namaPenyewa: "Budi Uji",
        nilai: 4,
        komentar: "Lokasi strategis dekat kampus.",
      },
    });
    const res = await GET_ULASAN(
      new Request(`http://localhost/api/v1/kos/${id}/ulasan`),
      ctx(id),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).data).toHaveLength(1);
  });

  it("GET 404 untuk kos yang tidak ada", async () => {
    const res = await GET_ULASAN(
      new Request("http://localhost/api/v1/kos/999999/ulasan"),
      ctx("999999"),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
  });
});

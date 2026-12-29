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
import { GET, POST } from "@/app/api/v1/kos/route";
import { prisma } from "@/lib/prisma";

const URL_KOS = "http://localhost/api/v1/kos";
const kirim = (body: string) =>
  POST(
    new Request(URL_KOS, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
    }),
  );

const baru = {
  nama: "Kos Cempaka Uji",
  tipe: "Campuran",
  deskripsi: "Hunian nyaman dekat kampus untuk pengujian.",
  tersedia: true,
};

beforeEach(async () => {
  if (!/(_uji|produk_test)/.test(process.env.DATABASE_URL ?? "")) {
    throw new Error("Pengujian wajib memakai basis data uji (produk_uji).");
  }
  await prisma.ulasan.deleteMany();
  await prisma.kos.deleteMany();
  await prisma.user.deleteMany({
    where: { email: { endsWith: "@contoh.test" } },
  });
  await prisma.user.create({
    data: {
      id: "uji-admin",
      name: "Admin Uji",
      email: "uji-admin@contoh.test",
      emailVerified: false,
      role: "ADMIN",
    },
  });
  vi.mocked(ambilSesi).mockResolvedValue({ id: "uji-admin", peran: "ADMIN" });
  await prisma.kos.create({
    data: {
      nama: "Kos Melati Uji",
      tipe: "Putri",
      deskripsi: "Data uji sintetis.",
      tersedia: true,
    },
  });
});

describe("GET dan POST /api/v1/kos", () => {
  it("GET 200 berisi satu kos beserta metadata paginasi", async () => {
    const res = await GET(new Request(URL_KOS));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.meta).toEqual({ halaman: 1, batas: 10, total: 1 });
  });

  it("GET 400 menolak parameter kueri di luar batas openapi.yaml", async () => {
    const res = await GET(new Request(`${URL_KOS}?batas=500`));
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
  });

  it("POST 201, header Location, dan cache ditandai basi", async () => {
    const res = await kirim(JSON.stringify(baru));
    expect(res.status).toBe(201);
    expect(res.headers.get("Location")).toMatch(/\/api\/v1\/kos\/\d+$/);
    expect(revalidateTag).toHaveBeenCalledWith("kos", "max");
  });
});

describe("POST /api/v1/kos menolak masukan salah", () => {
  it.each([
    ["JSON rusak", "{rusak", 400],
    ["nama kosong", JSON.stringify({ ...baru, nama: "" }), 422],
    [
      "tipe di luar pilihan",
      JSON.stringify({ ...baru, tipe: "Asrama" }),
      422,
    ],
    [
      "nama kos sudah terdaftar",
      JSON.stringify({ ...baru, nama: "Kos Melati Uji" }),
      409,
    ],
  ])("%s", async (_nama, body, status) => {
    const res = await kirim(body);
    expect(res.status).toBe(status);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

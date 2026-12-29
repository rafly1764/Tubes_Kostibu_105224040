import { afterAll, vi } from "vitest";
import { prisma } from "@/lib/prisma";

// DAL & layanan mengimpor "server-only"; di Vitest paket itu ditiru agar tidak melempar galat
vi.mock("server-only", () => ({}));

const url = process.env.DATABASE_URL ?? "";
if (!url.includes("_uji")) {
  throw new Error("DATABASE_URL bukan basis data uji. Periksa .env.test.");
}

afterAll(async () => {
  await prisma.$disconnect();
});

import { expect, test } from "@playwright/test";

test.describe("tanpa login", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("halaman tambah kos dialihkan ke /masuk", async ({ page }) => {
    await page.goto("/tambah");
    await expect(page).toHaveURL(/\/masuk/);
  });

  test("POST /api/v1/kos ditolak 401", async ({ page }) => {
    const res = await page.request.post("/api/v1/kos", {
      data: {
        nama: "Kos Tanpa Sesi",
        tipe: "Putri",
        deskripsi: "Tidak boleh tersimpan.",
      },
    });
    expect(res.status()).toBe(401);
    expect(res.headers()["content-type"]).toContain("application/problem+json");
  });
});

test.describe("sebagai pengguna1", () => {
  test.use({ storageState: "playwright/.auth/pengguna1.json" });

  test("peran salah: daftar pengguna ditolak 403 tanpa bocor email", async ({
    page,
  }) => {
    const res = await page.request.get("/api/v1/pengguna");
    expect(res.status()).toBe(403);
    expect(await res.text()).not.toContain("@uji.local");
  });

  test("objek milik pengguna2 (IDOR): PATCH dan DELETE menghasilkan 404 tanpa data", async ({
    page,
  }) => {
    const resPatch = await page.request.patch("/api/v1/kos/9002", {
      data: { nama: "Diubah oleh pengguna1" },
    });
    expect(resPatch.status()).toBe(404);
    expect(await resPatch.text()).not.toContain("Kos Cendana Uji 2");

    const resDel = await page.request.delete("/api/v1/kos/9002");
    expect(resDel.status()).toBe(404);
    expect(await resDel.text()).not.toContain("Kos Cendana Uji 2");
  });
});

test.describe("sebagai admin (kontrol positif)", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });

  test("daftar pengguna dapat dibaca (200)", async ({ page }) => {
    const res = await page.request.get("/api/v1/pengguna");
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain("pengguna1@uji.local");
  });
});

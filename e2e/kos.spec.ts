import { expect, test } from "@playwright/test";

test.use({ storageState: "playwright/.auth/pengguna1.json" });

test("pengguna menambah kos melalui formulir dan melihatnya di katalog", async ({
  page,
}) => {
  await page.goto("/tambah");
  await page.getByLabel("Nama Properti").fill("Kos E2E Modul 12");
  await page.getByLabel("Tipe Kos").selectOption("Putri");
  await page
    .getByLabel("Deskripsi Kos")
    .fill("Data sintetis kos dari pengujian E2E Playwright.");
  await page.getByRole("button", { name: "Simpan Kos" }).click();

  await expect(page.getByText("Kos tersimpan.")).toBeVisible();

  await page.goto("/kos");
  await expect(
    page.getByRole("heading", { name: "Kos E2E Modul 12" }),
  ).toBeVisible();
});

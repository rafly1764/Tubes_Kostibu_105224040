import { z } from "zod";

export const opsiTipeKos = ["Putra", "Putri", "Campuran"] as const;

// Aturan field bersama: formulir Modul 5/7 dan API Modul 8 (strictObject tolak field asing / mass assignment)
export const skemaKosDasar = z.strictObject({
  nama: z
    .string()
    .trim()
    .min(3, "Nama kos minimal 3 karakter.")
    .max(80, "Nama kos maksimal 80 karakter."),
  tipe: z.enum(opsiTipeKos, { error: "Tipe kos tidak dikenal." }),
  deskripsi: z
    .string()
    .trim()
    .max(500, "Deskripsi maksimal 500 karakter."),
});

// Skema FormData untuk Server Actions (Modul 5 & Modul 7)
export const skemaKos = skemaKosDasar.extend({
  tersedia: z.stringbool(),
});

export const skemaUlasan = z.object({
  namaPenyewa: z.string().trim().min(2, "Nama penyewa minimal 2 karakter."),
  komentar: z
    .string()
    .trim()
    .min(3, "Ulasan minimal 3 karakter.")
    .max(280, "Ulasan maksimal 280 karakter."),
  nilai: z.coerce
    .number()
    .int("Nilai harus bilangan bulat.")
    .min(1, "Nilai minimal 1.")
    .max(5, "Nilai maksimal 5."),
});

export type MasukanKos = z.infer<typeof skemaKos>;

// POST /api/v1/kos: JSON bertipe; tersedia boleh tidak dikirim
export const skemaKosBaru = skemaKosDasar.extend({
  tersedia: z.boolean().default(true),
});

// PATCH /api/v1/kos/{id}: semua field opsional, ketat menolak kunci asing, minimal satu dikirim
export const skemaKosUbah = z
  .strictObject({
    nama: z
      .string()
      .trim()
      .min(3, "Nama kos minimal 3 karakter.")
      .max(80, "Nama kos maksimal 80 karakter."),
    tipe: z.enum(opsiTipeKos, { error: "Tipe kos tidak dikenal." }),
    deskripsi: z
      .string()
      .trim()
      .max(500, "Deskripsi maksimal 500 karakter."),
    tersedia: z.boolean(),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, {
    error: "Kirim minimal satu field yang diubah.",
  });

export const skemaKueriKos = z.object({
  halaman: z.coerce.number().int().min(1).default(1),
  batas: z.coerce.number().int().min(1).max(50).default(10),
  tipe: z.enum(opsiTipeKos).optional(),
  q: z.string().trim().max(50).optional(),
});

export const skemaId = z.coerce.number().int().positive();

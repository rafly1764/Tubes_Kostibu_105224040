import { prisma } from "@/lib/prisma";
import { bersihkanDb, buatAkunUji, buatKosUji } from "../tests/fixture";

async function main() {
  await bersihkanDb();
  const p1 = await buatAkunUji("pengguna1", "PENGGUNA");
  const p2 = await buatAkunUji("pengguna2", "PENGGUNA");
  await buatAkunUji("admin", "ADMIN");

  await buatKosUji(p1.id, "Kos Melati Uji 1", "Putri", 9001, true);
  await buatKosUji(p2.id, "Kos Cendana Uji 2", "Putra", 9002, true);
  await buatKosUji(p2.id, "Kos Rahasia Nonaktif Uji", "Campuran", 9003, false);

  console.log("Seed uji selesai: 3 akun dan 3 kos sintetis.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

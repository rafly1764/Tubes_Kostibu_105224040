import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BUKTI_DIR = path.join(ROOT, "security", "bukti-sec03");
fs.mkdirSync(BUKTI_DIR, { recursive: true });

const POLA_RAHASIA = [
  { nama: "Private Key PEM", regex: /-----BEGIN (RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/ },
  { nama: "GitHub PAT", regex: /\bgh[pousr]_[A-Za-z0-9_]{36,}\b/ },
  { nama: "Google API Key", regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { nama: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { nama: "OpenAI / Stripe Secret Key", regex: /\bsk_(live|test)_[0-9a-zA-Z]{24,}\b/ },
  {
    nama: "DATABASE_URL dengan kredensial nyata",
    regex: /DATABASE_URL\s*=\s*["']?postgresql:\/\/[^:\s"']+:[^@\s"']+@/i,
  },
  {
    nama: "BETTER_AUTH_SECRET bernilai nyata",
    regex: /BETTER_AUTH_SECRET\s*=\s*["']?[A-Za-z0-9+/=_-]{16,}/,
  },
];

// 1. Cek berkas .env sensitif / .lab pada seluruh riwayat Git
const riwayatEnv = execFileSync(
  "git",
  ["log", "--all", "--oneline", "--", ".env", ".env.local", ".env.test", ".lab"],
  { encoding: "utf8" },
).trim();

const daftarTrackedEnv = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split(/\r?\n/)
  .filter((f) => /(^|\/)\.env(\.|$)|^\.lab\//i.test(f));

// 2. Pindai seluruh commit dalam riwayat penuh (--all)
const semuaCommit = execFileSync("git", ["rev-list", "--all"], {
  encoding: "utf8",
})
  .split(/\r?\n/)
  .filter(Boolean);

const temuan = [];

for (const hash of semuaCommit) {
  const diff = execFileSync(
    "git",
    ["show", "--pretty=format:", "--unified=0", hash],
    { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 },
  );
  let berkasSaatIni = "";
  for (const baris of diff.split(/\r?\n/)) {
    if (baris.startsWith("+++ b/")) {
      berkasSaatIni = baris.slice(6);
      continue;
    }
    if (!baris.startsWith("+") || baris.startsWith("+++")) continue;
    const isi = baris.slice(1);
    // Abaikan definisi regex di skrip scanner ini sendiri dan template dokumentasi placeholder
    if (berkasSaatIni === "scripts/sec-scan-secrets.mjs") continue;
    if (/^\.(agents|claude|windsurf)\/skills\//.test(berkasSaatIni)) continue;
    if (/<[^>]+>|USER:PASSWORD|user:password|johndoe:randompassword|contoh|placeholder|your-secret/i.test(isi)) continue;
    for (const pola of POLA_RAHASIA) {
      if (pola.regex.test(isi)) {
        temuan.push({ commit: hash.slice(0, 7), berkas: berkasSaatIni, aturan: pola.nama });
      }
    }
  }
}

const laporan = [
  "=== AUDIT SECRETS RIWAYAT GIT PENUH KOSIBU (sec-0.3) ===",
  `Waktu UTC              : ${new Date().toISOString()}`,
  `Total commit dipindai  : ${semuaCommit.length}`,
  `Berkas .env terlacak   : ${daftarTrackedEnv.join(", ") || "(tidak ada)"}`,
  `Riwayat .env/.lab Git  : ${riwayatEnv || "(kosong — 0 commit)"}`,
  `Total temuan secrets   : ${temuan.length}`,
  "",
  temuan.length === 0
    ? "HASIL: BERSIH (0 secrets ditemukan pada seluruh riwayat repository Git)."
    : "TEMUAN:\n" +
      temuan.map((t) => `- [${t.commit}] ${t.berkas}: ${t.aturan}`).join("\n"),
].join("\n");

fs.writeFileSync(path.join(BUKTI_DIR, "secrets-scan.txt"), `${laporan}\n`, "utf8");
console.log(laporan);

if (temuan.length > 0 || riwayatEnv.length > 0) {
  process.exit(1);
}

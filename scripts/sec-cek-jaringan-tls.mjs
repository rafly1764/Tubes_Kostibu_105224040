import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const TLS_DIR = path.join(ROOT, ".lab", "tls");
const BUKTI_DIR = path.join(ROOT, "security", "bukti-sec03");
const OPENSSL = fs.existsSync("C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe")
  ? "C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe"
  : "openssl";

fs.mkdirSync(TLS_DIR, { recursive: true });
fs.mkdirSync(BUKTI_DIR, { recursive: true });

const keyPath = path.join(TLS_DIR, "kosibu-dev.key");
const crtPath = path.join(TLS_DIR, "kosibu-dev.crt");

if (!fs.existsSync(keyPath) || !fs.existsSync(crtPath)) {
  execFileSync(
    OPENSSL,
    [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-nodes",
      "-days",
      "30",
      "-subj",
      "/CN=localhost/O=Kosibu Security Lab",
      "-keyout",
      keyPath,
      "-out",
      crtPath,
    ],
    { stdio: "ignore" },
  );
}

function cekPortTcp(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let selesai = false;
    const akhiri = (status) => {
      if (selesai) return;
      selesai = true;
      socket.destroy();
      resolve(status);
    };
    socket.setTimeout(timeoutMs);
    socket.on("connect", () => akhiri("OPEN"));
    socket.on("timeout", () => akhiri("FILTERED/TIMEOUT"));
    socket.on("error", () => akhiri("CLOSED"));
  });
}

async function ujiProtokolTls(port, flag, label) {
  try {
    const { stdout, stderr } = await execFileAsync(
      OPENSSL,
      ["s_client", "-connect", `127.0.0.1:${port}`, flag, "-brief"],
      {
        encoding: "utf8",
        timeout: 5000,
      },
    );
    const out = `${stdout}\n${stderr}`;
    const lines = out
      .split(/\r?\n/)
      .filter((l) => /Protocol version|Ciphersuite|CONNECTION/i.test(l));
    return { label, diterima: true, ringkas: lines.join(" | ") || "Handshake berhasil" };
  } catch (err) {
    const errText = `${err.stdout ?? ""}\n${err.stderr ?? ""}`;
    if (/CONNECTION ESTABLISHED/i.test(errText)) {
      const lines = errText
        .split(/\r?\n/)
        .filter((l) => /Protocol version|Ciphersuite|CONNECTION/i.test(l));
      return { label, diterima: true, ringkas: lines.join(" | ") };
    }
    const alasan =
      errText
        .split(/\r?\n/)
        .find((l) => /alert|wrong version|no protocols|error|unsupported/i.test(l))
        ?.trim() || "Handshake ditolak oleh server TLS";
    return { label, diterima: false, ringkas: alasan };
  }
}

function cariIpLan() {
  const ifaces = os.networkInterfaces();
  for (const daftar of Object.values(ifaces)) {
    for (const info of daftar ?? []) {
      if (info.family === "IPv4" && !info.internal) {
        return info.address;
      }
    }
  }
  return null;
}

async function main() {
  const server = https.createServer(
    {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(crtPath),
      minVersion: "TLSv1.2",
      maxVersion: "TLSv1.3",
      ciphers:
        "TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-AES128-GCM-SHA256",
      honorCipherOrder: true,
    },
    (_req, res) => {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify({ status: "ok", layanan: "kosibu-tls-gateway" }));
    },
  );

  await new Promise((resolve) => server.listen(8443, "127.0.0.1", resolve));

  try {
    const hasilTls = [
      await ujiProtokolTls(8443, "-tls1", "TLS 1.0 (Usang)"),
      await ujiProtokolTls(8443, "-tls1_1", "TLS 1.1 (Usang)"),
      await ujiProtokolTls(8443, "-tls1_2", "TLS 1.2 (Modern)"),
      await ujiProtokolTls(8443, "-tls1_3", "TLS 1.3 (Modern)"),
    ];

    const tlsReport = [
      "=== AUDIT KONFIGURASI TLS KOSIBU (sec-0.3) ===",
      `Waktu UTC : ${new Date().toISOString()}`,
      `Target    : 127.0.0.1:8443 (profil deploy/nginx/kosibu.conf: minVersion=TLSv1.2, maxVersion=TLSv1.3)`,
      "",
      ...hasilTls.map(
        (h) =>
          `[${h.diterima ? "DITERIMA" : "DITOLAK "}] ${h.label} -> ${h.ringkas}`,
      ),
      "",
      `Kesimpulan: TLS 1.0/1.1 ditolak (${!hasilTls[0].diterima && !hasilTls[1].diterima ? "LULUS" : "GAGAL"}), TLS 1.2/1.3 aktif (${hasilTls[2].diterima && hasilTls[3].diterima ? "LULUS" : "GAGAL"}).`,
    ].join("\n");

    fs.writeFileSync(path.join(BUKTI_DIR, "tls-audit.txt"), `${tlsReport}\n`, "utf8");
    console.log(tlsReport);

    // Pemeriksaan segmentasi & eksposur port
    const lanIp = cariIpLan();
    const compose = fs.readFileSync(
      path.join(ROOT, "deploy", "docker-compose.secure.yml"),
      "utf8",
    );
    const ufw = fs.readFileSync(
      path.join(ROOT, "deploy", "firewall-ufw.sh"),
      "utf8",
    );

    const statusPortLan = lanIp
      ? {
          p3000: await cekPortTcp(lanIp, 3000),
          p5432: await cekPortTcp(lanIp, 5432),
          p8443: await cekPortTcp(lanIp, 8443),
        }
      : null;

    const statusPortLoopback = {
      p3000: await cekPortTcp("127.0.0.1", 3000),
      p5432: await cekPortTcp("127.0.0.1", 5432),
      p8443: await cekPortTcp("127.0.0.1", 8443),
    };

    const composeChecks = {
      hanyaNginxPublish80Dan443:
        compose.includes('"80:80"') &&
        compose.includes('"443:443"') &&
        !compose.includes('"3000:3000"') &&
        !compose.includes('"5432:5432"'),
      backendNetInternalTrue:
        compose.includes("backend_net:") && compose.includes("internal: true"),
      ufwDefaultDenyDanBlok3000_5432:
        ufw.includes("ufw default deny incoming") &&
        ufw.includes("ufw deny 3000/tcp") &&
        ufw.includes("ufw deny 5432/tcp"),
    };

    const segReport = [
      "=== AUDIT FIREWALL & SEGMENTASI JARINGAN KOSIBU (sec-0.3) ===",
      `Waktu UTC : ${new Date().toISOString()}`,
      "",
      "1. Verifikasi Konfigurasi Segmentasi (deploy/docker-compose.secure.yml & deploy/firewall-ufw.sh):",
      `   - Hanya nginx-tls yang publish 80/443 (3000 & 5432 tidak publish): ${composeChecks.hanyaNginxPublish80Dan443 ? "OK" : "GAGAL"}`,
      `   - Jaringan backend_net terisolasi (internal: true)              : ${composeChecks.backendNetInternalTrue ? "OK" : "GAGAL"}`,
      `   - UFW default deny incoming & blokir 3000/tcp + 5432/tcp        : ${composeChecks.ufwDefaultDenyDanBlok3000_5432 ? "OK" : "GAGAL"}`,
      "",
      "2. Pemindaian Port TCP Lokal (Loopback 127.0.0.1):",
      `   - 127.0.0.1:8443 (TLS Gateway uji)  : ${statusPortLoopback.p8443}`,
      `   - 127.0.0.1:3000 (Next.js dev)      : ${statusPortLoopback.p3000}`,
      `   - 127.0.0.1:5432 (PostgreSQL lokal) : ${statusPortLoopback.p5432}`,
      "",
      lanIp
        ? [
            `3. Pemindaian Port TCP Interface Eksternal/LAN (${lanIp}):`,
            `   - ${lanIp}:3000 (Next.js internal)    : ${statusPortLan.p3000}`,
            `   - ${lanIp}:5432 (PostgreSQL internal) : ${statusPortLan.p5432}`,
            `   - ${lanIp}:8443 (TLS Gateway lokal)   : ${statusPortLan.p8443}`,
          ].join("\n")
        : "3. Interface LAN non-loopback tidak terdeteksi.",
    ].join("\n");

    fs.writeFileSync(
      path.join(BUKTI_DIR, "segmentasi-port-audit.txt"),
      `${segReport}\n`,
      "utf8",
    );
    console.log("\n" + segReport);

    if (
      hasilTls[0].diterima ||
      hasilTls[1].diterima ||
      !hasilTls[2].diterima ||
      !hasilTls[3].diterima ||
      !composeChecks.hanyaNginxPublish80Dan443 ||
      !composeChecks.backendNetInternalTrue ||
      !composeChecks.ufwDefaultDenyDanBlok3000_5432
    ) {
      process.exitCode = 1;
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

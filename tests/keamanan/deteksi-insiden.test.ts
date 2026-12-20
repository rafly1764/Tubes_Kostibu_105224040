import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { catatKejadian, samarkanEmail, type RekamanLogKeamanan } from "@/lib/log-keamanan";
import {
  evaluasiAturanDeteksi,
  KONFIGURASI_SEBELUM_TUNING,
  KONFIGURASI_SESUDAH_TUNING,
  terindikasiSqlInjection,
} from "@/lib/deteksi-insiden";

describe("Bagian B — Security Logging, Deteksi Serangan, dan Tuning Alert (sec-0.3)", () => {
  it("Skenario 1 (True Positive — RULE-01): 6 percobaan brute-force login dalam 60 detik memicu BRUTE_FORCE_LOGIN (HIGH)", () => {
    const emailTersamar = samarkanEmail("budi@contoh.test");
    const logs: RekamanLogKeamanan[] = Array.from({ length: 6 }, () =>
      catatKejadian("login_gagal", {
        email: emailTersamar,
        rute: "/sign-in/email",
      }),
    );

    const alerts = evaluasiAturanDeteksi(logs, KONFIGURASI_SESUDAH_TUNING);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].idAturan).toBe("RULE-01");
    expect(alerts[0].nama).toBe("BRUTE_FORCE_LOGIN");
    expect(alerts[0].tingkat).toBe("HIGH");
    expect(alerts[0].jumlahKejadian).toBe(6);
    expect(alerts[0].aktor).toBe("b***@contoh.test");
  });

  it("Skenario 2 (True Positive — RULE-02): 3 percobaan IDOR oleh user yang sama memicu IDOR_PROBING (HIGH)", () => {
    const logs: RekamanLogKeamanan[] = [42, 43, 44].map((kosId) =>
      catatKejadian("akses_ditolak", {
        userId: "u-budi",
        kosId,
        rute: "PATCH /api/v1/kos/[id]",
      }),
    );

    const alerts = evaluasiAturanDeteksi(logs, KONFIGURASI_SESUDAH_TUNING);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].idAturan).toBe("RULE-02");
    expect(alerts[0].nama).toBe("IDOR_PROBING");
    expect(alerts[0].tingkat).toBe("HIGH");
    expect(alerts[0].jumlahKejadian).toBe(3);
  });

  it("Skenario 3 (True Positive — RULE-03): upaya tampering sertifikat & kompromi kunci memicu peringatan CRITICAL", () => {
    const logs: RekamanLogKeamanan[] = [
      catatKejadian("verifikasi_sertifikat_gagal", {
        alasan: "tanda_tangan_tidak_sah",
        kid: "kosibu-ed25519-uji",
        kosId: 42,
      }),
      catatKejadian("verifikasi_sertifikat_gagal", {
        alasan: "fingerprint_tidak_cocok",
        kid: "kosibu-ed25519-uji",
        kosId: 42,
      }),
      catatKejadian("kunci_dikompromikan", {
        aktorId: "u-admin",
        kidTerkompromi: "kosibu-ed25519-uji",
        kidPengganti: "kosibu-ed25519-baru",
        alasan: "Simulasi kompromi insiden",
      }),
    ];

    const alerts = evaluasiAturanDeteksi(logs, KONFIGURASI_SESUDAH_TUNING);
    expect(alerts.map((a) => a.nama)).toEqual(
      expect.arrayContaining(["CRYPTO_KEY_COMPROMISE", "CRYPTO_TAMPER_ATTEMPT"]),
    );
    expect(alerts.every((a) => a.tingkat === "CRITICAL")).toBe(true);
  });

  it("Skenario 4 (True Positive — RULE-04): payload SQL Injection memicu SQLI_PROBE_DETECTED (HIGH)", () => {
    const payload = "%' OR 1=1 -- ";
    expect(terindikasiSqlInjection(payload, "ketat")).toBe(true);

    const logs = [
      catatKejadian("serangan_injeksi_terdeteksi", {
        rute: "GET /api/v1/kos",
        cuplikan: payload,
      }),
    ];
    const alerts = evaluasiAturanDeteksi(logs, KONFIGURASI_SESUDAH_TUNING);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].idAturan).toBe("RULE-04");
    expect(alerts[0].nama).toBe("SQLI_PROBE_DETECTED");
    expect(alerts[0].tingkat).toBe("HIGH");
  });

  it("Analisis Alert (Tuning False Positive -> 0 FP): lalu lintas pengguna normal memicu FP sebelum tuning, dan bersih sesudah tuning", () => {
    // 3 kejadian normal (benign): salah ketik 2x, 1x klik 404, pencarian "Kos Bu' Ani" & "Kos 24-Jam"
    const logNormal: RekamanLogKeamanan[] = [
      catatKejadian("login_gagal", {
        email: samarkanEmail("ani@contoh.test"),
        rute: "/sign-in/email",
      }),
      catatKejadian("login_gagal", {
        email: samarkanEmail("ani@contoh.test"),
        rute: "/sign-in/email",
      }),
      catatKejadian("akses_ditolak", {
        userId: "u-ani",
        kosId: 999,
        rute: "DELETE /api/v1/kos/[id]",
      }),
      catatKejadian("serangan_injeksi_terdeteksi", {
        rute: "GET /api/v1/kos",
        cuplikan: "Kos Bu' Ani",
      }),
      catatKejadian("serangan_injeksi_terdeteksi", {
        rute: "GET /api/v1/kos",
        cuplikan: "Kos 24-Jam",
      }),
    ];

    // Sebelum tuning: aturan terlalu sensitif memicu 3 False Positive!
    const fpSebelum = evaluasiAturanDeteksi(logNormal, KONFIGURASI_SEBELUM_TUNING);
    expect(fpSebelum.length).toBe(3);

    // Sesudah tuning: seluruh 3 False Positive tereliminasi!
    const fpSesudah = evaluasiAturanDeteksi(logNormal, KONFIGURASI_SESUDAH_TUNING);
    expect(fpSesudah).toHaveLength(0);
    expect(terindikasiSqlInjection("Kos Bu' Ani", "ketat")).toBe(false);
    expect(terindikasiSqlInjection("Kos 24-Jam", "ketat")).toBe(false);
  });

  it("Sinkronisasi Waktu & Privasi Log: stempel waktu berformat ISO 8601 UTC dan email disamarkan", () => {
    const entri = catatKejadian("login_gagal", {
      email: samarkanEmail("rahasia@contoh.test"),
      rute: "/sign-in/email",
    });
    expect(entri.waktu).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(entri.sumber).toBe("kosibu-app");
    expect(entri.email).toBe("r***@contoh.test");
  });
});

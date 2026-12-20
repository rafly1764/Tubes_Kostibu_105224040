import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/prisma";
import { catatKejadian, samarkanEmail } from "@/lib/log-keamanan";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  user: {
    additionalFields: {
      role: {
        type: ["PENGGUNA", "ADMIN"],
        required: false,
        defaultValue: "PENGGUNA",
        input: false, // tidak dapat diisi dari body pendaftaran
      },
    },
  },
  rateLimit: {
    enabled: true, // bawaan hanya aktif di produksi
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      if (ctx.context.returned instanceof APIError) {
        const email = String(ctx.body?.email ?? "");
        catatKejadian("login_gagal", {
          email: samarkanEmail(email),
          rute: ctx.path,
        });
      }
    }),
  },
  plugins: [nextCookies()], // wajib plugin terakhir
});

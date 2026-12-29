import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths(), react()],
  test: {
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["lib/**/*.ts", "app/dasbor/actions.ts"],
      exclude: [
        "lib/prisma.ts",
        "lib/auth.ts",
        "lib/data.ts",
        "lib/crypto.ts",
        "**/*.test.ts",
      ],
      reporter: ["text", "html"],
      thresholds: { lines: 70, branches: 60 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["{lib,app,components}/**/*.test.{ts,tsx}"],
        },
      },
      {
        extends: true,
        test: {
          name: "integrasi",
          include: ["tests/**/*.test.ts"],
          env: loadEnv(mode, process.cwd(), ""), // mode bawaan: "test" -> .env.test
          setupFiles: ["./tests/setup-integrasi.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
}));

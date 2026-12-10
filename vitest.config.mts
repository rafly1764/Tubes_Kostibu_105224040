import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths()], // agar alias @/ dikenali
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: loadEnv(mode, process.cwd(), ""), // mode = "test" -> .env.test
    fileParallelism: false, // satu basis data uji dipakai bergantian
    unstubGlobals: true, // fetch asli dikembalikan sebelum setiap uji
  },
}));

import { defineConfig } from "vitest/config";
export default defineConfig({
  publicDir: false,
  test: { environment: "node", include: ["atelier/*.test.ts"] },
});

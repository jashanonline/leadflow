import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    testTimeout: 20_000, // Many small database writes are slow while the disk is busy
    include: ["tests/unit/**/*.test.ts"],
    globalSetup: "tests/unit/global-setup.ts",
    setupFiles: "tests/unit/setup.ts",
    pool: "forks",
    maxWorkers: 3,
  },
});

import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    // Some tests write and read whole PDF files, which takes a while on a busy laptop.
    testTimeout: 60_000, include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"] },
});

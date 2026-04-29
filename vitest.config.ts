import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    testTimeout: 45_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      /** Enforce coverage on pure modules; extension entrypoints need Chrome/DOM to exercise. */
      include: ["src/shared/**/*.ts"],
      exclude: ["**/*.d.ts"],
      thresholds: {
        lines: 85,
        branches: 60,
        functions: 90,
        statements: 85,
      },
    },
  },
});

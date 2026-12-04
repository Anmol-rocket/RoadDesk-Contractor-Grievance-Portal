import { defineConfig } from "vitest/config";

// End-to-end tests: start real `next start` servers and talk to them over HTTP only.
// Run with `npm run test:e2e`, which builds the app first.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/e2e/**/*.e2e.test.ts"],
    testTimeout: 180_000,
    hookTimeout: 300_000,
    fileParallelism: false,
  },
});

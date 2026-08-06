import { defineConfig, devices } from "@playwright/test";

// Smoke tests run against a deployed URL (default: production). Point at a
// local server with E2E_BASE_URL=http://localhost:3000 when iterating.
const baseURL = process.env.E2E_BASE_URL ?? "https://faithflow-seven.vercel.app";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});

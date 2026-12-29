import { defineConfig, devices } from "@playwright/test";

const port = process.env.E2E_PORT || "3000";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 12_000 },
  retries: 0,
  reporter: [
    ["list"],
    ["json", { outputFile: "test-results/78-luong.json" }],
  ],
  use: {
    baseURL: `http://localhost:${port}`,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});

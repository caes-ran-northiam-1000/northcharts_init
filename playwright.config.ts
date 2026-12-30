import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests run the real API and the real web app.
 *
 * Environment variables:
 *   NC_PYTHON           Python interpreter with the API installed (default: python3)
 *   NC_CHROMIUM_PATH    Use a specific Chromium binary instead of Playwright's download
 */
const pythonBin = process.env.NC_PYTHON ?? "python3";
const chromiumPath = process.env.NC_CHROMIUM_PATH;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  retries: isCI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: chromiumPath
      ? {
          executablePath: chromiumPath,
          args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--no-zygote"],
        }
      : {},
  },
  projects: [{ name: "chromium", use: { browserName: "chromium", viewport: { width: 1360, height: 900 } } }],
  webServer: [
    {
      // Clear the test database before the server starts, so every run begins empty.
      command: `${pythonBin} ../../tests/e2e/reset-db.py && ${pythonBin} -m uvicorn app.main:app --host 127.0.0.1 --port 8000`,
      cwd: "apps/api",
      url: "http://127.0.0.1:8000/health",
      reuseExistingServer: !isCI,
      timeout: 60_000,
      env: { NC_DATABASE_PATH: ".e2e/northcharts-e2e.db", NC_LOG_LEVEL: "WARNING" },
    },
    {
      command: "pnpm --filter @northcharts/web dev",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
  ],
});

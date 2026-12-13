import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3300);
const BASE = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
const production = process.env.E2E_DEV !== "1";
const build = production && process.env.E2E_PRODUCTION !== "1" ? "npm run build && " : "";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    // Full headless Chromium: the default headless shell has no getUserMedia, so fake-microphone journeys fail.
    channel: "chromium",
    baseURL: BASE, trace: "retain-on-failure", permissions: ["microphone"],
    launchOptions: { args: ["--use-fake-device-for-media-stream"] },
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testMatch: /supervisor|layout|api/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `${build}npm run db:seed && npx next ${production ? "start" : "dev"} -p ${PORT}`,
        url: `${BASE}/api/health`,
        reuseExistingServer: false,
        timeout: build ? 600_000 : 180_000,
        env: { DATABASE_URL: "", PGLITE_DIR: "./.pglite-e2e", BETTER_AUTH_URL: BASE, BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-123", AUTH_RATE_LIMIT: "off" },
      },
});

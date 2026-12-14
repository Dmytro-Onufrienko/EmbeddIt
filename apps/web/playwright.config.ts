import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const API_PORT = 3101;

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts", // not *.spec.ts, so Vitest does not pick these up
  timeout: 180_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Submit judges on the API. Its database is not used by /submissions, so none is started.
      command: "pnpm --filter api build && node ../api/dist/main.js",
      port: API_PORT,
      env: { PORT: String(API_PORT), DATABASE_URL: "postgres://unused@127.0.0.1:1/unused", JUDGE_WORKERS: "2", WEB_ORIGIN: `http://localhost:${PORT}` },
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm build && pnpm start -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      env: { NEXT_PUBLIC_API_URL: `http://localhost:${API_PORT}` },
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});

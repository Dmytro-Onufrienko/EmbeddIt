import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const SERVER_PORT = 3101;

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
      // The server needs PostgreSQL: `pnpm db:up` locally, a service container in CI.
      command: "pnpm --filter server build && node ../server/dist/main.js",
      port: SERVER_PORT,
      env: {
        PORT: String(SERVER_PORT),
        DATABASE_URL: process.env.DATABASE_URL ?? "postgres://embeddit:embeddit@localhost:5432/embeddit",
        JUDGE_WORKERS: "2",
        AUTH_GUEST: "true",
        PUBLIC_URL: `http://localhost:${PORT}`,
      },
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm build && pnpm start -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      env: { SERVER_URL: `http://localhost:${SERVER_PORT}` },
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});

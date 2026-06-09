import { defineConfig, devices } from "@playwright/test";

const env = {
  BASE_URL: Deno.env.get("BASE_URL"),
  CI: Deno.env.get("CI"),
};

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: env.CI ? 1 : 2,
  forbidOnly: !!env.CI,
  retries: env.CI ? 2 : 0,
  reporter: [
    ["html", { outputFolder: "playwright-report" }],
  ],
  use: {
    baseURL: env.BASE_URL || "http://localhost:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 10000,
    navigationTimeout: 30000,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
      },
    },
  ],
  webServer: {
    command: "deno task dev",
    url: env.BASE_URL || "http://localhost:5173",
    reuseExistingServer: !env.CI,
    timeout: 30000,
  },
});

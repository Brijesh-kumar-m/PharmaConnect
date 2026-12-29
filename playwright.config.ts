import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3199";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 40000,
  expect: { timeout: 6500 },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3199",
    url: baseURL,
    env: { DEMO_ONLY: "true", NEXT_TELEMETRY_DISABLED: "1" },
  },
  use: {
    baseURL,
    launchOptions: {
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    },
  },
  projects: [
    { name: "Desktop", use: { viewport: { width: 1440, height: 960 } } },
    {
      name: "Phone",
      use: {
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});

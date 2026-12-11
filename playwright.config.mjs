import { defineConfig } from "@playwright/test"

const baseURL = "http://127.0.0.1:4173"
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.mjs",
  outputDir: ".reports/m04/playwright",
  fullyParallel: true,
  workers: 2,
  retries: 0,
  use: {
    baseURL,
    browserName: "chromium",
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    colorScheme: "light",
    locale: "en-US",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL,
    reuseExistingServer: false,
  },
})

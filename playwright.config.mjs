/* global process */

import { defineConfig } from "@playwright/test"

const externalOrigin = process.env.JHL_TEST_ORIGIN
const baseURL = externalOrigin ?? "http://127.0.0.1:4173"
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.mjs",
  outputDir: ".reports/m05/playwright",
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
  webServer: externalOrigin ? undefined : {
    command: "npm run cf:preview -- --port 4173",
    url: baseURL,
    reuseExistingServer: false,
  },
})

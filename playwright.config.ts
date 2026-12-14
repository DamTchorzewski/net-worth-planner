import { defineConfig, devices } from "@playwright/test";

// E2E tests run against the production build served statically as a single-page app, the same files
// Firebase Hosting gets. Headers from firebase.json are not applied by `serve`; `pnpm health` proves
// them on the live site.
//
// Browser: system Chrome by default (no download needed). In CI use PW_CHANNEL=chromium after
// `pnpm exec playwright install chromium`.
const PORT = 4300;
const channel = process.env["PW_CHANNEL"] ?? "chrome";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    ...(channel === "chromium" ? {} : { channel }),
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "pnpm build && pnpm preview",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env["CI"],
    timeout: 300_000,
  },
});

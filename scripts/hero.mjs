// Records the README hero from a running production build (`pnpm build && pnpm preview`):
//   node scripts/hero.mjs [http://localhost:4300]
// A real session on a fresh profile (the invented sample household, English, dark theme): the overview,
// a path picked in the switcher, the stress test run, the year's cash flow, then the light theme.
// The browser's own screencast frames go to .scratch/hero/ with their times; then
// `python scripts/hero-gif.py` turns them into docs/images/hero.gif (at most 15 s).

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:4300";
const OUT = ".scratch/hero";

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env["PW_CHANNEL"] ?? "chrome" });
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  colorScheme: "dark",
  locale: "en-GB",
  serviceWorkers: "block",
});
const page = await context.newPage();
await page.goto(`${BASE}/en`);
await page.locator("main h1").first().waitFor();
await page.waitForLoadState("networkidle");
await page.waitForTimeout(1200);

const frames = [];
const cdp = await context.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
  const file = `${String(frames.length).padStart(4, "0")}.jpg`;
  writeFileSync(`${OUT}/${file}`, Buffer.from(data, "base64"));
  frames.push({ file, at: Date.now() });
  void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });

const pause = (ms) => page.waitForTimeout(ms);
const nav = (name) => page.getByRole("navigation").getByRole("link", { name, exact: true }).first();

await pause(1600);
// Pick a path in the switcher: the chart and the numbers follow it.
await page.locator(".wl-switcher-item", { hasText: "Overpay the mortgage" }).click();
await pause(1500);
await page.locator(".wl-switcher-item", { hasText: "Baseline plan" }).click();
await pause(600);

// The stress test: thousands of seeded paths in workers.
await nav("Stress test").click();
await page.locator("main h1").first().waitFor();
await pause(700);
await page.getByRole("button", { name: /^Run [\d,]+ simulations$/ }).click();
await page.getByTestId("sim-status").filter({ hasText: "simulated" }).waitFor({ timeout: 20_000 });
await pause(1800);
await page.mouse.wheel(0, 520);
await pause(1400);

// The year's money as a Sankey.
await nav("Cash flow").click();
await page.locator("main h1").first().waitFor();
await pause(2200);

// Back to the overview in the light theme.
await nav("Overview").click();
await page.locator("main h1").first().waitFor();
await pause(500);
await page.getByRole("radio", { name: /light/i }).check({ force: true });
await pause(1800);

await cdp.send("Page.stopScreencast");
await browser.close();
writeFileSync(`${OUT}/frames.json`, JSON.stringify(frames));
console.log(`- ${frames.length} frames in ${OUT}, ${(frames.at(-1).at - frames[0].at) / 1000} s`);

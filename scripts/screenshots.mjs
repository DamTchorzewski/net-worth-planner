// Takes the README screenshots from a running production build (`pnpm build && pnpm preview`):
//   node scripts/screenshots.mjs [http://localhost:4300]
// Every page in English, light and dark, on a fresh browser profile, so the data is the invented
// sample household. Output: docs/images/screenshots/<page>-<theme>.png (desktop) and
// mobile-<page>-<theme>.png. Then `python scripts/hero-gif.py` makes docs/images/hero.gif.

import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:4300";
const OUT = "docs/images/screenshots";
const PAGES = [
  "overview",
  "net-worth",
  "cashflow",
  "loans",
  "taxes",
  "scenarios",
  "simulation",
  "data",
];
const MOBILE = ["overview", "simulation"];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env["PW_CHANNEL"] ?? "chrome" });

async function shoot(theme, name, viewport, file) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: viewport.width < 600 ? 2 : 1,
    colorScheme: theme,
    reducedMotion: "reduce",
    locale: "en-GB",
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/en${name === "overview" ? "" : `/${name}`}`);
  await page.locator("main h1").first().waitFor();
  if (name === "simulation") {
    await page.getByRole("button", { name: /^Run [\d,]+ simulations$/ }).click();
    await page
      .getByTestId("sim-status")
      .filter({ hasText: "simulated" })
      .waitFor({ timeout: 20_000 });
  }
  // Charts draw after their library loads; give them a moment to settle.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${file}` });
  console.log(`- ${OUT}/${file}`);
  await context.close();
}

for (const theme of ["light", "dark"]) {
  for (const name of PAGES)
    await shoot(theme, name, { width: 1440, height: 900 }, `${name}-${theme}.png`);
  for (const name of MOBILE)
    await shoot(theme, name, { width: 390, height: 844 }, `mobile-${name}-${theme}.png`);
}
await browser.close();

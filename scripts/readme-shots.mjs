// Raw screenshots for the README boards: desktop at 1440x900 scale 2, phone at 390x844 scale 3, dark theme,
// the invented sample household on a fresh profile. Run: pnpm readme:shots (live site; SITE_URL=http://localhost:4300
// for a local preview), then pnpm readme:showcase.
import fs from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.SITE_URL ?? "https://wealthlab.damreboot.pl";
const OUT = process.argv[2] ?? ".scratch/readme-shots";
fs.mkdirSync(OUT, { recursive: true });

const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const mob = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};
const browser = await chromium.launch();

async function shoot(opts, name, file) {
  const context = await browser.newContext({
    ...opts,
    colorScheme: "dark",
    reducedMotion: "reduce",
    locale: "en-GB",
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/en${name === "overview" ? "" : `/${name}`}`);
  await page.locator("main h1").first().waitFor();
  // The sample stays; its banner goes, so the overview opens on the figures as a returning visit does.
  if (name === "overview") {
    await page.locator('html[data-app="ready"]').waitFor({ state: "attached" });
    await page.getByRole("button", { name: "Keep the sample and edit it" }).click();
    await page.getByRole("heading", { name: "You are looking at a sample household" }).waitFor({
      state: "detached",
    });
    // Every path's own range: a small run each, a moment after the plan settles (the ring only on wide screens).
    if (!opts.isMobile)
      await page.getByRole("img", { name: /chance of reaching|never run out/ }).waitFor();
    await page.waitForTimeout(2500);
  }
  if (name === "simulation") {
    await page.getByRole("button", { name: /^Run [\d,]+ Monte Carlo simulations$/ }).click();
    await page
      .getByTestId("sim-status")
      .filter({ hasText: "simulated" })
      .waitFor({ timeout: 30_000 });
    // A phone opens on the result: scroll back to the ring after the run.
    if (opts.isMobile) await page.evaluate(() => globalThis.scrollTo(0, 0));
  }
  // A phone's cash flow tab: the diagram and the path cards under it.
  if (name === "cashflow" && opts.isMobile)
    await page.getByRole("heading", { name: /^Where the money goes in/ }).evaluate((h) => {
      h.scrollIntoView({ block: "start" });
      globalThis.scrollBy(0, -12);
    });
  if (name === "loans") {
    await page.getByLabel("Overpayment", { exact: true }).fill("500");
    await page.getByLabel("Overpayment", { exact: true }).blur();
  }
  // Charts draw after their library loads; give them a moment to settle.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${file}.png` });
  console.log("shot", file);
  await context.close();
}

for (const name of ["overview", "simulation", "scenarios", "cashflow", "net-worth", "loans"])
  await shoot(desk, name, `desk-${name}`);
for (const name of ["overview", "simulation", "cashflow"]) await shoot(mob, name, `mob-${name}`);
await browser.close();

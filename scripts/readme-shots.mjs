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
  if (name === "simulation") {
    await page.getByRole("button", { name: /^Run [\d,]+ simulations$/ }).click();
    await page
      .getByTestId("sim-status")
      .filter({ hasText: "simulated" })
      .waitFor({ timeout: 30_000 });
    // On a phone the results sit below the run settings.
    if (opts.isMobile)
      await page.getByRole("heading", { name: "How often the plan holds" }).evaluate((h) => {
        h.scrollIntoView({ block: "start" });
        globalThis.scrollBy(0, -96);
      });
  }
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

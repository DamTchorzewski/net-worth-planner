import type { Page } from "@playwright/test";

/** Every page template, in Polish (at /) and English (under /en). */
const PATHS = [
  "/",
  "/net-worth",
  "/cashflow",
  "/loans",
  "/taxes",
  "/scenarios",
  "/simulation",
  "/data",
  "/settings",
];
export const ROUTES = [
  ...PATHS,
  ...PATHS.map((p) => (p === "/" ? "/en" : `/en${p}`)),
  "/no-such-page",
];

/** Collects console errors and uncaught exceptions (CSP violations show up as console errors). */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));
  return errors;
}

/**
 * Records every request that leaves the app's own origin. WealthLab promises that nothing leaves the
 * browser, so the list must stay empty (the NBP rates are the one opt-in exception, tested apart).
 */
export function trackForeignRequests(page: Page, origin: string) {
  const foreign: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.startsWith("data:") || url.startsWith("blob:")) return;
    if (new URL(url).origin !== origin) foreign.push(url);
  });
  return foreign;
}

/**
 * Waits until the app has hydrated the prerendered page and settled: before that the page shows
 * but does not react yet (the app starts after the first paint, public/boot.js).
 */
export async function ready(page: Page) {
  await page.locator('html[data-app="ready"]').waitFor({ state: "attached" });
  await page.locator("main h1").first().waitFor();
}

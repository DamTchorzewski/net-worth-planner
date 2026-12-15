import { expect, test } from "@playwright/test";
import { ready } from "./helpers";

// The PWA promise: after the first visit the app opens and moves between pages with no network.
test("works offline after the first visit", async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await ready(page);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 45_000 })
    .toBe(true);

  // Going offline while the worker still prefetches the build would fail its install: wait until a
  // version of the app is fully cached and this page is one of its clients.
  await expect
    .poll(() => page.evaluate(async () => (await fetch("/ngsw/state")).text()), {
      timeout: 30_000,
    })
    .toMatch(/=== Version \w+ ===\s+Clients: \S/);
  await context.setOffline(true);
  await page.reload();
  await ready(page);

  await page.goto("/en/loans");
  await expect(page.locator("main h1")).toHaveText(/Loans/);
  await page.goto("/simulation");
  await ready(page);
});

test("has an installable manifest", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(`/${href}`)).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512"]),
  );
});

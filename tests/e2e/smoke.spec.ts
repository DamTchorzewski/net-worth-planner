import { expect, test } from "@playwright/test";
import { ready, ROUTES, trackErrors, trackForeignRequests } from "./helpers";

for (const route of ROUTES) {
  test(`smoke ${route}`, async ({ page, baseURL }) => {
    const errors = trackErrors(page);
    const foreign = trackForeignRequests(page, new URL(baseURL!).origin);
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);
    await ready(page);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute(
      "lang",
      route.startsWith("/en") ? "en" : "pl",
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "horizontal scroll").toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    expect(foreign).toEqual([]);
  });
}

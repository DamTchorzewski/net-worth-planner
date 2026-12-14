import { expect, test } from "@playwright/test";
import { ready } from "./helpers";

test.use({ reducedMotion: "reduce" });

test("nothing animates with prefers-reduced-motion: reduce", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const long = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => {
        const timing = a.effect?.getComputedTiming();
        return Number(timing?.duration ?? 0) > 1 || timing?.iterations === Infinity;
      })
      .map((a) => (a as CSSAnimation).animationName ?? "animation"),
  );
  expect(long).toEqual([]);
});

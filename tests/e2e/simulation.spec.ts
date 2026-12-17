import { expect, test } from "@playwright/test";
import { ready, trackErrors } from "./helpers";

test("the stress test runs 10 000 seeded paths in workers and repeats them exactly", async ({
  page,
  isMobile,
}) => {
  const errors = trackErrors(page);
  await page.goto("/en/simulation");
  await ready(page);

  await page
    .getByRole("combobox", { name: "Path to test" })
    .selectOption({ label: "Overpay the mortgage" });
  await page.getByRole("radio", { name: /Fat tails/ }).check();
  await page.getByRole("spinbutton", { name: "Seed" }).fill("7");
  await page.getByRole("button", { name: "Run 10,000 Monte Carlo simulations" }).click();

  const status = page.getByTestId("sim-status");
  await expect(status).toHaveText(/10,000 paths simulated in [\d.]+ s\./, { timeout: 15_000 });
  const numbers = page.getByTestId("sim-numbers");
  const first = await numbers.innerText();
  expect(first).toMatch(/Median net worth in \d{4}/);
  await expect(
    page.getByRole("img", { name: /never run out of money|chance of reaching/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /^Fan chart of net worth over 40 years/ }),
  ).toBeVisible();
  // Wide screens list the stress tests as cards, a phone as verdict rows above the settings.
  await expect(
    page.getByTestId(isMobile ? "stress-verdicts" : "stress-cards").getByRole("listitem"),
  ).toHaveCount(4);
  await expect(page.getByTestId(isMobile ? "mc-numbers" : "swr").first()).toContainText(
    /\d+\.\d{2}%/,
  );

  // Same seed, same settings: the same numbers.
  await page.getByRole("button", { name: "Run 10,000 Monte Carlo simulations" }).click();
  await expect(status).toHaveText(/simulated/);
  await expect.poll(() => numbers.innerText()).toBe(first);

  await page.getByText("Show the numbers as a table").click();
  await expect(
    page.getByRole("region", { name: "Range of outcomes" }).getByRole("row"),
  ).toHaveCount(41);
  expect(errors).toEqual([]);
});

import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { ready, trackErrors } from "./helpers";

test("the overview shows the plan summary, the paths, the Monte Carlo panel and the year's flows", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "wide screens only; the phone has its own test");
  const errors = trackErrors(page);
  await page.goto("/en");
  await ready(page);

  const summary = page.getByRole("region", { name: "Plan summary" });
  await expect(summary.getByTestId("kpi-net-worth")).toHaveText(/PLN\s[\d,]+/);
  await expect(summary).toContainText("Anna & Piotr");
  await expect(summary).toContainText("4 parallel paths");

  const switcher = page.getByRole("group", { name: "Scenarios" });
  await expect(switcher).toContainText("Baseline plan");
  // The sample comes with three paths besides the baseline; the limit hides "Add a path".
  await expect(switcher.getByRole("button")).toHaveCount(4);
  await expect(switcher.getByRole("button", { name: "Baseline plan" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The quick Monte Carlo run fills the ring, the figures and the stress verdicts.
  await expect(
    page.getByRole("img", { name: /^\d+% chance of reaching Financial independence by 2046$/ }),
  ).toBeVisible();
  // The long sentences wait behind info buttons, as in the concept.
  await expect(page.getByTestId("goal-progress")).toHaveCount(0);
  await page.getByRole("button", { name: "About the goal" }).click();
  await expect(page.getByTestId("goal-progress")).toContainText(/\d+% of the goal/);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("goal-progress")).toHaveCount(0);
  await expect(page.getByTestId("mc-numbers")).toContainText(/Safe withdrawal rate\s*\d+\.\d{2}%/);
  const verdicts = page.getByTestId("stress-verdicts").getByRole("listitem");
  await expect(verdicts).toHaveCount(4);
  await expect(verdicts.first()).toContainText(
    /Market crash\s*(Safe|Caution|At risk) \(\d+% odds\)/,
  );
  // The projection: a line per path, the legend inside the plot, the year card listing every path.
  const chart = page.getByRole("img", { name: /Line chart of projected net worth/ });
  await expect(chart).toBeVisible();
  for (const name of ["Overpay the mortgage", "Invest 3 000 more", "Lump sum and a sabbatical"]) {
    await expect(chart).toContainText(name);
  }
  await expect(
    page.getByRole("heading", { name: /Multiverse net worth projection 2026–2050/ }),
  ).toBeVisible();
  // The cash flow stream: the year's money and today's allocation, then a card per path.
  await expect(
    page.getByRole("img", { name: /Where the money of \d{4} goes: Taxes/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Where the money is today: Real estate/ }),
  ).toBeVisible();
  await expect(page.getByRole("article", { name: "Baseline plan" })).toContainText(/PLN\s[\d.]+m/);
  await expect(page.getByRole("article", { name: "Overpay the mortgage" })).toContainText(
    /PLN\s[\d.]+m[\s\S]*\(\d{4}\)/,
  );

  // The concept's run button runs the full simulation right here, with the stress test's settings.
  await page.getByRole("button", { name: "Run 10,000 Monte Carlo simulations" }).click();
  await expect(page.getByTestId("mc-status")).toHaveText(/10,000 paths simulated in [\d.]+ s\./, {
    timeout: 15_000,
  });
  expect(errors).toEqual([]);
});

test("the chart's View menu switches to today's money and Export downloads every path", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the chart menus are on wide screens");
  const errors = trackErrors(page);
  await page.goto("/en");
  await ready(page);
  const chart = page.getByRole("img", { name: /Line chart of projected net worth/ });
  const nominal = await chart.getAttribute("aria-label");

  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "In today's money" }).click();
  await expect(chart).not.toHaveAttribute("aria-label", nominal!);
  await page.getByRole("button", { name: "View", exact: true }).click();
  await expect(page.getByRole("menuitemradio", { name: "In today's money" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.keyboard.press("Escape");

  // A 40-year plan opens on its next 25 years; the menu shows the whole plan.
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "The whole plan" }).click();
  await expect(page.getByRole("heading", { name: /projection 2026–2065/ })).toBeVisible();

  await page.getByRole("button", { name: "Export", exact: true }).click();
  const csvDownload = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Every path as CSV" }).click();
  const csv = await readFile((await (await csvDownload).path())!, "utf8");
  const lines = csv.trimEnd().split("\r\n");
  expect(lines[0]).toBe(
    "Year,Baseline plan,Overpay the mortgage,Invest 3 000 more,Lump sum and a sabbatical," +
      "Baseline plan (In today's money),Overpay the mortgage (In today's money)," +
      "Invest 3 000 more (In today's money),Lump sum and a sabbatical (In today's money)",
  );
  expect(lines).toHaveLength(41);

  await page.getByRole("button", { name: "Export", exact: true }).click();
  // The item waits for the chart library, which loads when the browser is idle.
  const svgItem = page.getByRole("menuitem", { name: "Chart as SVG image" });
  await expect(svgItem).not.toHaveAttribute("aria-disabled", "true");
  const svgDownload = page.waitForEvent("download");
  await svgItem.click();
  const svg = await readFile((await (await svgDownload).path())!, "utf8");
  expect(svg).toMatch(/^<svg[\s\S]*<\/svg>$/);
  expect(errors).toEqual([]);
});

test("a phone gets its own screens: tiles, path chips and a bottom tab bar", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "the phone layout");
  const errors = trackErrors(page);
  await page.goto("/en");
  await ready(page);

  await expect(page.getByRole("region", { name: "Plan summary" })).toBeHidden();
  await expect(page.getByTestId("tile-net-worth")).toHaveText(/PLN\s[\d,]+/);
  const switcher = page.getByRole("group", { name: "Scenarios" });
  await switcher.getByRole("button", { name: "Invest 3 000 more" }).click();
  await expect(switcher.getByRole("button", { name: "Invest 3 000 more" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("img", { name: /Line chart of projected net worth/ })).toBeVisible();
  // The Monte Carlo panel and the flows have their own tabs on a phone.
  await expect(page.getByTestId("stress-verdicts")).toBeHidden();

  const tabs = page.getByRole("navigation", { name: "Sections" });
  await expect(tabs.getByRole("link", { name: "Multiverse" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await tabs.getByRole("link", { name: "Monte Carlo" }).click();
  await expect(page).toHaveURL(/\/en\/simulation$/);
  await expect(page.getByTestId("mc-numbers")).toContainText(/Safe withdrawal\s*\d+\.\d{2}%/);
  await expect(page.getByTestId("stress-verdicts").getByRole("listitem")).toHaveCount(4);

  await tabs.getByRole("link", { name: "Cash flow" }).click();
  await expect(page).toHaveURL(/\/en\/cashflow$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Cashflow stream & scenarios/);
  await expect(page.getByRole("img", { name: /Flow diagram of/ })).toBeVisible();
  const deck = page.getByRole("region", { name: "Your paths at a glance" });
  await expect(deck.getByRole("article")).toHaveCount(4);
  // A dot per card: the last one brings the last card into view.
  await page.getByRole("button", { name: "Show Lump sum and a sabbatical" }).click();
  await expect(deck.getByRole("article", { name: "Lump sum and a sabbatical" })).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Show Lump sum and a sabbatical" }),
  ).toHaveAttribute("aria-current", "true");

  await tabs.getByRole("link", { name: "Paths" }).click();
  await expect(page).toHaveURL(/\/en\/scenarios$/);
  await expect(tabs.getByRole("link", { name: "Paths" })).toHaveAttribute("aria-current", "page");
  expect(errors).toEqual([]);
});

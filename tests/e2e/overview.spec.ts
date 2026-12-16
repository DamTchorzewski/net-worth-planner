import { expect, test } from "@playwright/test";
import { ready, trackErrors } from "./helpers";

test("the overview shows the plan summary, the baseline path, goal progress and the year's flows", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/en");
  await ready(page);

  const summary = page.getByRole("region", { name: "Plan summary" });
  await expect(summary.getByTestId("kpi-net-worth")).toHaveText(/PLN\s[\d,]+/);
  await expect(summary).toContainText("Anna & Piotr");

  const switcher = page.getByRole("group", { name: "Scenarios" });
  await expect(switcher).toContainText("Baseline plan");
  // The sample comes with three paths besides the baseline; the limit hides "Add a path".
  await expect(switcher.getByRole("button")).toHaveCount(4);
  await expect(switcher.getByRole("button", { name: "Baseline plan" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The quick Monte Carlo run fills the ring, the P10–P90 band and the stress verdicts.
  await expect(
    page.getByRole("img", { name: /^\d+% chance of reaching Financial independence by 2046$/ }),
  ).toBeVisible();
  await expect(page.getByTestId("goal-progress")).toContainText(/\d+% of the goal/);
  const verdicts = page.getByTestId("stress-verdicts").getByRole("listitem");
  await expect(verdicts).toHaveCount(4);
  await expect(verdicts.first()).toContainText(/Market crash\s*(Safe|Caution|At risk)\s*\d+%/);
  await expect(page.getByRole("img", { name: /Line chart of projected net worth/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /Flow diagram of/ })).toBeVisible();
  await expect(page.getByRole("article", { name: "Baseline plan" })).toContainText(/PLN\s[\d,]+/);
  expect(errors).toEqual([]);
});

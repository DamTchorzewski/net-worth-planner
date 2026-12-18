import { expect, test } from "@playwright/test";
import { ready, trackErrors } from "./helpers";

test("a forked path with its own event is compared, survives a reload and can be deleted", async ({
  page,
  isMobile,
}) => {
  const errors = trackErrors(page);
  await page.goto("/en/scenarios");
  await ready(page);
  const table = page.getByTestId("compare-table");
  // A header row plus the baseline and three sample paths.
  await expect(table.getByRole("row")).toHaveCount(5);

  // The sample already has three paths: the limit is reached.
  await expect(page.getByRole("button", { name: "Fork a path" })).toBeDisabled();
  await page.getByRole("button", { name: "Delete Invest 3 000 more" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(table.getByRole("row")).toHaveCount(4);

  await page.getByRole("button", { name: "Fork a path" }).click();
  const editor = page.getByRole("region", { name: /What differs on/ });
  await expect(editor.getByRole("heading", { level: 2 })).toHaveText(/Path C/);
  await expect(editor.getByRole("heading", { level: 2 })).toBeFocused();
  await editor.getByRole("textbox", { name: "Name of the path" }).fill("World trip");
  await editor.getByRole("button", { name: "Save the name and settings" }).click();
  await expect(editor.getByRole("status")).toHaveText("Saved.");

  await editor.getByRole("button", { name: "Add one-off event" }).click();
  const dialog = page.getByRole("dialog", { name: "Add one-off event" });
  await dialog.getByLabel("Name").fill("Trip");
  await dialog.getByLabel("Date").fill("2030-03-01");
  await dialog.getByLabel("Amount").fill("80000");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("path-events")).toContainText("only on this path");

  const row = table.getByRole("row", { name: /World trip/ });
  await expect(row).toContainText("PLN");
  await expect(row).toContainText(/Never crosses|Falls behind/);

  await page.reload();
  await ready(page);
  await expect(
    page.getByTestId("compare-table").getByRole("row", { name: /World trip/ }),
  ).toBeVisible();
  await page.goto("/en");
  await ready(page);
  await page
    .getByRole("group", { name: "Scenarios" })
    .getByRole("button", { name: "World trip" })
    .click();
  await expect(
    page.getByRole("group", { name: "Scenarios" }).getByRole("button", { name: "World trip" }),
  ).toHaveAttribute("aria-pressed", "true");
  // The path cards: on the overview on wide screens, on the cash flow tab on a phone.
  if (isMobile) {
    await page
      .getByRole("navigation", { name: "Sections" })
      .getByRole("link", { name: "Cash flow" })
      .click();
    await ready(page);
  }
  // The short card: the value at the end of the plan and the path's own first event.
  await expect(page.getByRole("article", { name: "World trip" })).toContainText(
    /PLN\s[\d.]+m[\s\S]*\(\d{4}\)/,
  );
  expect(errors).toEqual([]);
});

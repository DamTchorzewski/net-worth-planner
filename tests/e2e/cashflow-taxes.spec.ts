import { expect, test } from "@playwright/test";
import { ready, trackErrors } from "./helpers";

test("an income, an expense and a one-off event can be added and survive a reload", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/en/cashflow");
  await ready(page);
  await expect(page.getByRole("img", { name: /Flow diagram of/ })).toBeVisible();

  await page.getByRole("button", { name: "Add income" }).click();
  let dialog = page.getByRole("dialog", { name: "Add income" });
  await dialog.getByLabel("Name").fill("Side project");
  await dialog.getByLabel("Type of income").selectOption("other");
  await dialog.getByRole("textbox", { name: /^Amount/ }).fill("1500");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Side project/ })).toBeVisible();

  await page.getByRole("button", { name: "Add expense" }).click();
  dialog = page.getByRole("dialog", { name: "Add expense" });
  await dialog.getByLabel("Name").fill("Gym");
  await dialog.getByLabel("Category").selectOption("health");
  await dialog.getByLabel("Amount").fill("200");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Gym/ })).toBeVisible();

  await page.getByRole("button", { name: "Add one-off event" }).click();
  dialog = page.getByRole("dialog", { name: "Add one-off event" });
  await dialog.getByLabel("Name").fill("Wedding");
  await dialog.getByLabel("Date").fill("2028-06-10");
  await dialog.getByLabel("Amount").fill("40000");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Wedding/ })).toContainText("40,000.00");

  await expect
    .poll(async () => {
      await page.reload();
      await ready(page);
      return page.getByRole("row", { name: /Side project|Gym|Wedding/ }).count();
    })
    .toBe(3);
  expect(errors).toEqual([]);
});

test("the Taxes page shows each person's year with the legal sources", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/taxes");
  await ready(page);
  await expect(page.getByRole("radio", { name: /Polska/ })).toBeChecked();
  const anna = page.getByRole("article", { name: "Anna" });
  await expect(anna).toContainText("Składki społeczne (ZUS)");
  await expect(anna).toContainText("PPK z pensji");
  const piotr = page.getByRole("article", { name: "Piotr" });
  await expect(piotr).toContainText("PIT (liniowy 19%)");
  await expect(
    page.getByRole("link", { name: /isap\.sejm|Ustawa o podatku dochodowym/ }).first(),
  ).toHaveAttribute("href", /^https:\/\/isap\.sejm\.gov\.pl\//);

  await page.getByRole("radio", { name: /Dochody netto/ }).check();
  await expect(
    page.getByRole("status").filter({ hasText: "Profil podatkowy: Dochody netto." }),
  ).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  expect(errors).toEqual([]);
});

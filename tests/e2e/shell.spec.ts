import { expect, test } from "@playwright/test";
import { ready } from "./helpers";

test("the language switch keeps the page", async ({ page }) => {
  await page.goto("/loans");
  await ready(page);
  await expect(page.locator("h1")).toHaveText("Kredyty");
  // The language and the theme live in the menu on every screen.
  await page.getByRole("button", { name: "Otwórz menu" }).click();
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/loans$/);
  await expect(page.locator("h1")).toHaveText("Loans");
  await expect(page).toHaveTitle("Loans | WealthLab");
});

test("the theme choice survives a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/en");
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByTitle("Dark").locator("visible=true").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the skip link moves focus to the content", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Przejdź do treści" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main#main")).toBeFocused();
});

test("the menu is a dialog that closes with Escape and opens every page", async ({ page }) => {
  await page.goto("/en");
  await ready(page);
  const open = page.getByRole("button", { name: "Open menu" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "WealthLab" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await dialog.getByRole("link", { name: "Loans" }).click();
  await expect(page).toHaveURL(/\/en\/loans$/);
  await expect(dialog).toBeHidden();
});

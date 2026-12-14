import { expect, test } from "@playwright/test";
import { ready } from "./helpers";

test("the language switch keeps the page", async ({ page, isMobile }) => {
  await page.goto("/loans");
  await ready(page);
  await expect(page.locator("h1")).toHaveText("Kredyty");
  if (isMobile) await page.getByRole("button", { name: "Otwórz menu" }).click();
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/loans$/);
  await expect(page.locator("h1")).toHaveText("Loans");
  await expect(page).toHaveTitle("Loans | WealthLab");
});

test("the theme choice survives a reload", async ({ page, isMobile }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/en");
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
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

test("the mobile menu is a dialog that closes with Escape", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the dialog exists on small screens only");
  await page.goto("/en");
  await ready(page);
  const open = page.getByRole("button", { name: "Open menu" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "WealthLab" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

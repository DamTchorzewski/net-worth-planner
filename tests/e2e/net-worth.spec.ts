import { expect, type Page, test } from "@playwright/test";
import { ready, trackErrors, trackForeignRequests } from "./helpers";

/** Resolves when the stored plan (IndexedDB) contains `text`, so a reload reads the change. */
async function storedContains(page: Page, text: string) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            new Promise<string>((resolve) => {
              const open = indexedDB.open("wealthlab");
              open.onsuccess = () => {
                const db = open.result;
                if (!db.objectStoreNames.contains("plans")) return resolve("");
                const get = db.transaction("plans").objectStore("plans").get("main");
                get.onsuccess = () => resolve(JSON.stringify(get.result ?? ""));
                get.onerror = () => resolve("");
              };
              open.onerror = () => resolve("");
            }),
        ),
      { timeout: 5000 },
    )
    .toContain(text);
}

async function dialog(page: Page, name: string) {
  const d = page.getByRole("dialog", { name });
  await expect(d).toBeVisible();
  return d;
}

test("an asset can be added, edited and deleted, and each change survives a reload", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("/en/net-worth");
  await ready(page);

  // Add
  await page.getByRole("button", { name: "Add asset" }).click();
  let form = await dialog(page, "Add asset");
  await form.getByLabel("Name").fill("Emergency fund");
  await form.getByLabel("Kind").selectOption("savings");
  await form.getByLabel("Balance").fill("12 345.67");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
  const row = page.getByRole("row", { name: /Emergency fund/ });
  await expect(row).toContainText("12,345.67");
  await storedContains(page, "Emergency fund");
  await page.reload();
  await ready(page);
  await expect(page.getByRole("row", { name: /Emergency fund/ })).toContainText("12,345.67");

  // Edit
  await page.getByRole("button", { name: "Edit Emergency fund" }).click();
  form = await dialog(page, "Edit asset");
  await expect(form.getByLabel("Balance")).toHaveValue("12345.67");
  await form.getByLabel("Balance").fill("20000");
  await form.getByRole("button", { name: "Save" }).click();
  await storedContains(page, '"balance":"20000"');
  await page.reload();
  await ready(page);
  await expect(page.getByRole("row", { name: /Emergency fund/ })).toContainText("20,000.00");

  // Delete
  await page.getByRole("button", { name: "Delete Emergency fund" }).click();
  const confirm = await dialog(page, "Delete");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("row", { name: /Emergency fund/ })).toHaveCount(0);
  await expect
    .poll(async () => {
      await page.reload();
      await ready(page);
      return page.getByRole("row", { name: /Emergency fund/ }).count();
    })
    .toBe(0);
  expect(errors).toEqual([]);
});

test("a form with mistakes says what is wrong and moves focus to the first field", async ({
  page,
}) => {
  await page.goto("/net-worth");
  await ready(page);
  await page.getByRole("button", { name: "Dodaj aktywo" }).click();
  const form = await dialog(page, "Dodaj aktywo");
  await form.getByLabel("Saldo").fill("dużo");
  await form.getByRole("button", { name: "Zapisz" }).click();
  await expect(form.getByRole("alert")).toHaveText("2 pola wymagają poprawki.");
  await expect(form.getByLabel("Nazwa")).toBeFocused();
  await expect(form.getByLabel("Nazwa")).toHaveAttribute("aria-invalid", "true");
  await expect(form.getByText("Wpisz liczbę, np. 1234,56.")).toBeVisible();
});

test("a loan added on Net worth gets a schedule and an overpayment simulator", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/en/net-worth");
  await ready(page);
  await page.getByRole("button", { name: "Add liability" }).click();
  const form = await dialog(page, "Add liability");
  await form.getByLabel("Name").fill("Test mortgage");
  await form.getByLabel("Amount borrowed").fill("300000");
  await form.getByLabel("Interest rate a year (%)").fill("6");
  await form.getByLabel("Term in months").fill("240");
  await form.getByLabel("Paid out on").fill("2025-01-15");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Test mortgage/ })).toBeVisible();

  await page
    .getByRole("row", { name: /Test mortgage/ })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/\/en\/loans\?loan=/);
  await expect(page.getByLabel("Loan", { exact: true })).toHaveValue(/debt-/);
  await page.getByRole("textbox", { name: "Overpayment" }).fill("1000");
  const shorter = page.locator(".wl-panel", {
    has: page.getByRole("heading", { name: "Shorter term" }),
  });
  await expect(shorter).toContainText("Interest saved");
  await shorter.getByRole("button", { name: /Save/ }).click();
  await expect(page.getByText("The overpayment is saved in your plan.")).toBeVisible();
  await storedContains(page, '"recurringOverpayment":{"amount":"1000"');
  expect(errors).toEqual([]);
});

test("NBP rates are fetched only after the opt-in, and nothing else leaves the browser", async ({
  page,
  baseURL,
}) => {
  const foreign = trackForeignRequests(page, new URL(baseURL!).origin);
  await page.route("https://api.nbp.pl/**", (route) => {
    const code = /rates\/a\/(\w+)\//.exec(route.request().url())?.[1]?.toUpperCase() ?? "USD";
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        table: "A",
        code,
        rates: [{ no: "242/A/NBP/2026", effectiveDate: "2026-12-11", mid: 3.6512 }],
      }),
    });
  });

  await page.goto("/en/net-worth");
  await ready(page);
  const fetch = page.getByRole("button", { name: "Fetch today's NBP rates" });
  await expect(fetch).toBeDisabled();
  expect(foreign).toEqual([]);

  await page.goto("/en/settings");
  await ready(page);
  await page.getByLabel("Allow fetching rates from NBP").check();
  await page.goto("/en/net-worth");
  await ready(page);
  await fetch.click();
  await expect(page.getByText("1 rate fetched from NBP.")).toBeVisible();
  await expect(page.getByRole("row", { name: /1 USD = PLN/ }).first()).toContainText("NBP");
  expect(
    foreign.every((url) => url.startsWith("https://api.nbp.pl/api/exchangerates/rates/a/usd/")),
  ).toBe(true);
  expect(foreign).toHaveLength(1);
});

test("a visitor can leave the sample household for an empty plan", async ({ page }) => {
  await page.goto("/en");
  await ready(page);
  await expect(
    page.getByRole("heading", { name: "You are looking at a sample household" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start my own plan" }).click();
  await expect(page.getByRole("heading", { name: "Your plan is empty" })).toBeVisible();
  await storedContains(page, '"sample":false');
  await page.reload();
  await ready(page);
  await expect(page.getByRole("heading", { name: "Your plan is empty" })).toBeVisible();
});

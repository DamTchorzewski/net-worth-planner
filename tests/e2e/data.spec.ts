import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { ready, trackErrors } from "./helpers";

const fixture = (name: string) => path.join(process.cwd(), "engine", "io", "fixtures", name);

/**
 * Everything the page does stays in the browser: the only requests are plain GETs of the app's own
 * pages and code (no query string, no body); nothing is sent anywhere.
 */
function trackOutgoing(page: Page, origin: string) {
  const sent: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.startsWith("data:") || url.startsWith("blob:")) return;
    const u = new URL(url);
    if (u.origin !== origin || req.method() !== "GET" || u.search !== "" || req.postData()) {
      sent.push(`${req.method()} ${url}`);
    }
  });
  return sent;
}

async function replaceFromPreview(page: Page) {
  await page
    .getByTestId("plan-preview")
    .getByRole("button", { name: "Replace my plan with this one" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Replace my plan with this one" })
    .click();
  await expect(page.getByTestId("data-done")).toHaveText(
    "The plan is replaced. The overview shows it.",
  );
}

test("a plan backed up to JSON opens again after the plan changed, and nothing leaves the browser", async ({
  page,
  isMobile,
  baseURL,
}) => {
  const errors = trackErrors(page);
  await page.goto("/en/data");
  await ready(page);
  const sent = trackOutgoing(page, new URL(baseURL!).origin);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download the plan (JSON)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^wealthlab-plan-\d{4}-\d{2}-\d{2}\.json$/);
  const json = await readFile((await file.path())!, "utf8");
  expect(JSON.parse(json)).toMatchObject({ format: "wealthlab-plan", version: 1 });

  const csv = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download the projection (CSV)" }).click();
  const rows = (await readFile((await (await csv).path())!, "utf8")).trim().split("\r\n");
  expect(rows[0]).toBe(
    "year,income,expenses,taxes,debt_service,net_cash_flow,assets,liabilities,net_worth,net_worth_real",
  );
  expect(rows).toHaveLength(41);

  // Start over with an empty plan, then bring the backup back.
  await page.goto("/en/settings");
  await ready(page);
  await page.getByRole("button", { name: /empty plan/i }).click();
  await page.getByRole("dialog").getByRole("button").last().click();
  await page.goto("/en/data");
  await ready(page);
  await page.getByLabel("Plan file").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  const preview = page.getByTestId("plan-preview");
  await expect(preview).toContainText("Anna & Piotr");
  await expect(preview).toContainText("Scenario paths3");
  await replaceFromPreview(page);
  await page.goto("/en");
  await ready(page);
  // Wide screens name the plan in the summary line; a phone shows its net worth as a tile.
  if (isMobile) await expect(page.getByTestId("tile-net-worth")).toHaveText(/PLN\s[\d,]+/);
  else
    await expect(page.getByRole("region", { name: "Plan summary" })).toContainText("Anna & Piotr");

  await page.goto("/en/data");
  await ready(page);
  await page.getByLabel("Plan file").setInputFiles({
    name: "notes.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"hello": 1}'),
  });
  await expect(page.getByRole("alert")).toHaveText("This file is JSON, but not a WealthLab plan.");
  expect(sent).toEqual([]);
  expect(errors).toEqual([]);
});

test("an encrypted backup needs its password", async ({ page }) => {
  test.slow();
  const errors = trackErrors(page);
  await page.goto("/en/data");
  await ready(page);

  await page.getByRole("button", { name: "Download encrypted backup" }).click();
  await expect(page.getByText("Use at least 10 characters.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("blue kettle under rain");
  await page.getByLabel("Repeat the password").fill("blue kettle under rain");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download encrypted backup" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/-encrypted\.json$/);
  const text = await readFile((await file.path())!, "utf8");
  expect(text).not.toContain("Anna");

  await page.getByLabel("Plan file").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(text),
  });
  await page.getByLabel("Password of the backup").fill("red kettle under rain");
  await page.getByRole("button", { name: "Decrypt" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Wrong password, or the file was changed after it was saved.",
  );
  await page.getByLabel("Password of the backup").fill("blue kettle under rain");
  await page.getByRole("button", { name: "Decrypt" }).click();
  await expect(page.getByTestId("plan-preview")).toContainText("Anna & Piotr");
  expect(errors).toEqual([]);
});

test("a share link opens the plan on another visit, and can be declined", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/en/data");
  await ready(page);
  await page.getByRole("button", { name: "Create the link" }).click();
  const link = await page.getByLabel("Link to this plan").inputValue();
  expect(link).toMatch(/\/en\/data#plan=[\w-]+$/);

  await page.goto("/en/settings");
  await ready(page);
  await page.getByRole("button", { name: /empty plan/i }).click();
  await page.getByRole("dialog").getByRole("button").last().click();

  await page.goto(link);
  await ready(page);
  const preview = page.getByTestId("plan-preview");
  await expect(preview.getByRole("heading")).toHaveText("A plan was shared with you");
  await preview.getByRole("button", { name: "Keep my plan" }).click();
  await expect(preview).toBeHidden();
  expect(new URL(page.url()).hash).toBe("");

  await page.goto(link);
  await ready(page);
  await replaceFromPreview(page);
  expect(new URL(page.url()).hash).toBe("");
  expect(errors).toEqual([]);
});

test("an anonymous share link hides the names and scales the net worth", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/en/data");
  await ready(page);
  await page.getByRole("checkbox", { name: /Hide names and scale the amounts/ }).check();
  await page.getByLabel("Net worth in the link").fill("250000");
  await page.getByRole("button", { name: "Create the link" }).click();
  const link = await page.getByLabel("Link to this plan").inputValue();

  await page.goto(link);
  await ready(page);
  const preview = page.getByTestId("plan-preview");
  await expect(preview).toContainText("Shared plan");
  await expect(preview).toContainText(/PLN\s2(49,99\d|50,00\d)/);
  await expect(preview).not.toContainText("Anna");
  expect(errors).toEqual([]);
});

test("a bank statement becomes monthly incomes and expenses", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/en/data");
  await ready(page);
  await page.getByLabel("Bank", { exact: true }).selectOption({ label: "PKO BP" });
  await page.getByLabel("Statement file (CSV, OFX, QFX)").setInputFiles(fixture("pko.csv"));
  const summary = page.getByTestId("statement-summary");
  await expect(summary).toContainText("7 transactions from");
  await expect(summary.getByRole("checkbox")).toHaveCount(5);
  await summary.getByRole("checkbox", { name: "Money in" }).uncheck();
  await summary.getByRole("button", { name: "Add 4 to the plan" }).click();
  await expect(page.getByTestId("data-done")).toHaveText(
    "4 added to Cash flow. Adjust them there.",
  );

  await page.goto("/en/cashflow");
  await ready(page);
  await expect(page.getByText("Living costs (from a statement)")).toBeVisible();
  expect(errors).toEqual([]);
});

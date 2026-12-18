import { describe, expect, it } from "vitest";
import { projectWithTaxes, sampleHousehold } from "@engine/index";
import { en } from "../../core/i18n/messages.en";
import type { ChartPalette } from "../../shared/charts/chart-theme";
import { yearSankey } from "./year-sankey";

const palette = {
  accent: "#a",
  positive: "#p",
  negative: "#n",
  warning: "#w",
  ink2: "#i",
  scenarios: ["#s1", "#s2", "#s3", "#s4"],
} as ChartPalette;

describe("yearSankey", () => {
  const h = { ...sampleHousehold("2026-12-15"), scenarios: [] };
  const projection = projectWithTaxes(h);
  const year = projection.years[1]!;
  const sankey = yearSankey(
    year,
    h,
    palette,
    en.cashflow,
    (_, category) => category,
    { kindName: (kind) => en.kinds.asset[kind], mainAccountId: projection.mainAccountId },
    0.05,
  );
  const into = (key: string) =>
    sankey.links.filter((l) => l.target === key).reduce((s, l) => s + l.value, 0);
  const outOf = (key: string) =>
    sankey.links.filter((l) => l.source === key).reduce((s, l) => s + l.value, 0);

  it("keeps the budget balanced: everything that flows in flows out", () => {
    expect(outOf("budget")).toBeCloseTo(into("budget"), 2);
  });

  it("splits what is kept by the kind of account it lands in", () => {
    const kinds = sankey.links.filter((l) => l.source === "savings").map((l) => l.target);
    expect(kinds.length).toBeGreaterThan(1);
    expect(kinds.every((k) => k.startsWith("kind:"))).toBe(true);
    // Own savings flows go to the sample's IKE and IKZE ETFs; the surplus to the current account.
    expect(kinds).toContain("kind:etf");
    expect(kinds).toContain("kind:cash");
    expect(outOf("savings")).toBeCloseTo(into("savings"), 2);
    const labels = new Map(sankey.nodes.map((n) => [n.key, n.label]));
    expect(labels.get("savings")).toBe(en.cashflow.savings);
    expect(labels.get("kind:etf")).toBe(en.kinds.asset.etf);
  });

  it("merges incomes and expense categories into one band each on a phone", () => {
    const phone = yearSankey(
      year,
      h,
      palette,
      en.cashflow,
      (_, category) => category,
      { kindName: (kind) => en.kinds.asset[kind], mainAccountId: projection.mainAccountId },
      0.05,
      true,
    );
    // Nothing but incomes flows in: the budget is the income band itself.
    expect(phone.links.filter((l) => l.target === "budget")).toEqual([]);
    expect(phone.nodes[0]).toMatchObject({ key: "budget", label: en.cashflow.kpiIncome });
    expect(phone.nodes.filter((n) => n.key.startsWith("cat:")).map((n) => n.key)).toEqual([
      "cat:all",
    ]);
    const total = (s: typeof phone, key: string) =>
      s.links.filter((l) => l.source === key).reduce((a, l) => a + l.value, 0);
    expect(total(phone, "budget")).toBeCloseTo(total(sankey, "budget"), 2);
  });

  it("lists the same flows as rows for the table", () => {
    expect(sankey.rows).toHaveLength(sankey.links.length);
    expect(sankey.rows.some((r) => r.from === en.cashflow.savings)).toBe(true);
  });

  it("colours each band by what it is", () => {
    const color = (key: string) => sankey.nodes.find((n) => n.key === key)?.color;
    expect(color("taxes")).toBe("#n");
    expect(color("savings")).toBe("#s3");
    expect(color("kind:etf")).toBe("#s1");
    expect(color("kind:cash")).toBe("#p");
  });
});

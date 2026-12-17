import { describe, expect, it } from "vitest";
import { projectWithTaxes, sampleHousehold } from "@engine/index";
import type { PlanPath } from "../../core/state/plan.store";
import { pathsCsv } from "./paths-csv";

describe("pathsCsv", () => {
  const h = { ...sampleHousehold("2026-12-15"), scenarios: [] };
  const projection = projectWithTaxes(h);
  const path = (id: string, name: string, slot: number): PlanPath => ({
    id,
    name,
    note: "",
    slot,
    household: h,
    projection,
    comparison: null,
    scenario: null,
  });
  const csv = pathsCsv(
    [path("baseline", "Baseline plan", 0), path("a", 'Sell the "flat", then rent', 1)],
    (p) => p.name,
    { year: "Year", real: "today's money" },
  );
  const lines = csv.trimEnd().split("\r\n");

  it("has a header and one row per year", () => {
    expect(lines[0]).toBe(
      `Year,Baseline plan,"Sell the ""flat"", then rent",Baseline plan (today's money),"Sell the ""flat"", then rent (today's money)"`,
    );
    expect(lines).toHaveLength(projection.years.length + 1);
  });

  it("writes plain numbers with dot decimals, nominal then real", () => {
    const first = projection.years[0]!;
    expect(lines[1]).toBe(
      [
        first.year,
        first.netWorth.toFixed(),
        first.netWorth.toFixed(),
        first.netWorthReal.toFixed(),
        first.netWorthReal.toFixed(),
      ].join(","),
    );
  });

  it("is empty without paths", () => {
    expect(pathsCsv([], () => "", { year: "Year", real: "real" })).toBe("");
  });
});

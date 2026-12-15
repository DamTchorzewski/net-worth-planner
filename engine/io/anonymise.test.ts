import { describe, expect, it } from "vitest";
import { parseHousehold } from "../model/household";
import { netWorthOn } from "../model/net-worth";
import { sampleHousehold } from "../model/sample";
import { project } from "../projection/project";
import { anonymise, type AnonymousLabels } from "./anonymise";

const TODAY = "2026-12-15";
const labels: AnonymousLabels = {
  household: "Shared plan",
  person: (n) => `Person ${n}`,
  account: (n) => `Account ${n}`,
  liability: (n) => `Debt ${n}`,
  income: (n) => `Income ${n}`,
  expense: (n) => `Expense ${n}`,
  event: (n) => `Event ${n}`,
  goal: (n) => `Goal ${n}`,
  path: (n) => `Path ${n}`,
};
const household = sampleHousehold(TODAY);
const shared = anonymise(household, "100000", TODAY, labels);

describe("anonymise", () => {
  it("scales today's net worth to the base and keeps the plan valid", () => {
    expect(() => parseHousehold(shared)).not.toThrow();
    expect(Math.abs(netWorthOn(shared, TODAY).netWorth.toNumber() - 100_000)).toBeLessThan(5);
  });

  it("keeps the proportions of the projection", () => {
    const before = project(household).years;
    const after = project(shared).years;
    const ratio = 100_000 / netWorthOn(household, TODAY).netWorth.toNumber();
    for (const i of [0, 9, 19]) {
      expect(after[i]!.netWorth.toNumber() / before[i]!.netWorth.toNumber()).toBeCloseTo(ratio, 2);
    }
  });

  it("leaves no original name, note or history behind", () => {
    const text = JSON.stringify(shared);
    for (const word of ["anna", "piotr", "kraków", "etf msci", "sabbatical", "holidays"]) {
      expect(text.toLowerCase()).not.toContain(word);
    }
    expect(shared.snapshots).toEqual([]);
    expect(shared.scenarios.every((s) => s.note === "")).toBe(true);
  });

  it("gives a path's changed item its base label and a new item the next number", () => {
    const flows = shared.flows.filter((f) => f.kind === "expense").length;
    const holidays = household.flows.findIndex((f) => f.id === "holidays");
    const invest = shared.scenarios[1]!.upserts.flows;
    const changed = invest.find((f) => f.id === shared.flows[holidays]!.id)!;
    expect(changed.name).toBe(shared.flows[holidays]!.name);
    expect(invest.find((f) => f !== changed)!.name).toBe(`Expense ${flows + 1}`);
  });
});

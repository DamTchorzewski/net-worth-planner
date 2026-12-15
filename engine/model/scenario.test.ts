import { describe, expect, it } from "vitest";
import { project } from "../projection/project";
import { taxPluginFor } from "../tax/plugin";
import { parseHousehold } from "./household";
import { sampleHousehold } from "./sample";
import {
  applyScenario,
  comparePaths,
  forkScenario,
  scenarioChangeCount,
  scenarioRemove,
  scenarioRevert,
  scenarioUpsert,
} from "./scenario";

const base = sampleHousehold("2026-12-15");

describe("applyScenario", () => {
  it("a fresh fork projects exactly like the baseline", () => {
    const fork = applyScenario(base, forkScenario("p", "Path"));
    const a = project({ ...base, scenarios: [] });
    const b = project(fork);
    expect(b.years.map((y) => y.netWorth.toFixed())).toEqual(
      a.years.map((y) => y.netWorth.toFixed()),
    );
  });

  it("replaces, adds and removes items by id and keeps the rest from the baseline", () => {
    let s = forkScenario("p", "Path");
    s = scenarioUpsert(s, "flows", {
      ...base.flows.find((f) => f.id === "living")!,
      amount: "5000",
    });
    s = scenarioUpsert(s, "events", {
      id: "boat",
      name: "Boat",
      date: "2030-01-01",
      amount: "-10000",
      currency: "PLN",
    });
    s = scenarioRemove(s, "flows", "holidays", true);
    const h = applyScenario(base, s);
    expect(h.flows.find((f) => f.id === "living")!.amount).toBe("5000");
    expect(h.flows.some((f) => f.id === "holidays")).toBe(false);
    expect(h.events.map((e) => e.id)).toContain("boat");
    expect(h.flows.length).toBe(base.flows.length - 1);
    expect(scenarioChangeCount(s)).toBe(3);
    // A baseline change reaches the path when the path does not override that item.
    const changed = {
      ...base,
      flows: base.flows.map((f) => (f.id === "kids" ? { ...f, amount: "1" } : f)),
    };
    expect(applyScenario(changed, s).flows.find((f) => f.id === "kids")!.amount).toBe("1");
    // Reverting brings the baseline version back.
    expect(applyScenario(base, scenarioRevert(s, "flows", "holidays")).flows.length).toBe(
      base.flows.length,
    );
  });

  it("clears references to accounts the path removes", () => {
    const s = scenarioRemove(forkScenario("p", "Path"), "accounts", "ike", true);
    const h = applyScenario(base, s);
    expect(h.accounts.some((a) => a.id === "ike")).toBe(false);
    expect(h.flows.find((f) => f.id === "ike-in")!.toAccountId).toBeUndefined();
    expect(() => parseHousehold(h)).not.toThrow();
  });

  it("overrides assumptions only where the path says so", () => {
    const s = { ...forkScenario("p", "Path"), assumptions: { inflation: "6" } };
    const h = applyScenario(base, s);
    expect(h.assumptions.inflation).toBe("6");
    expect(h.assumptions.mainAccountId).toBe("ror");
  });
});

describe("sample paths", () => {
  const taxed = (h: typeof base) => {
    const plugin = taxPluginFor(h)!;
    return project(h, {
      tax: (income) => plugin.incomeTax(income, h),
      capitalGainsRate: plugin.capitalGainsRate,
    });
  };
  const baseline = taxed({ ...base, scenarios: [] });
  const path = (id: string) =>
    taxed(
      applyScenario(
        base,
        base.scenarios.find((s) => s.id === id)!,
      ),
    );

  it("has three paths that each validate", () => {
    expect(base.scenarios.map((s) => s.id)).toEqual(["overpay", "invest", "b2b"]);
  });

  it("overpaying the mortgage pays it off sooner", () => {
    const debtFree = (p: ReturnType<typeof project>) =>
      p.years.find((y) => Number(y.debts["mortgage"] ?? "0") === 0)?.year;
    expect(debtFree(path("overpay"))!).toBeLessThan(debtFree(baseline)!);
  });

  it("investing more ends above the baseline and the sabbatical starts below it", () => {
    expect(comparePaths(baseline, path("invest")).end.difference).toBeGreaterThan(0);
    const b2b = comparePaths(baseline, path("b2b"));
    expect(b2b.at[0]!.difference).toBeLessThan(0);
    // Behind after the sabbatical, ahead again on the lower lump-sum tax.
    expect(b2b.crossings.map((c) => c.ahead)).toEqual([false, true]);
  });
});

describe("comparePaths", () => {
  it("reports differences at 5, 10 and 20 years and the year the path pulls ahead", () => {
    const baseline = project({ ...base, scenarios: [] });
    const s = scenarioUpsert(
      scenarioUpsert(forkScenario("p", "Path"), "events", {
        id: "dip",
        name: "Dip",
        date: "2027-06-01",
        amount: "-50000",
        currency: "PLN",
      }),
      "flows",
      {
        id: "extra",
        name: "Extra pay",
        kind: "income",
        category: "other",
        amount: "2000",
        currency: "PLN",
        every: "month",
        from: "2027-07-01",
        growth: "none",
        growthRate: "0",
        gross: false,
        ppk: false,
      },
    );
    const c = comparePaths(baseline, project(applyScenario(base, s)));
    expect(c.at.map((a) => a.years)).toEqual([5, 10, 20]);
    expect(c.at[0]!.year).toBe(baseline.years[4]!.year);
    expect(c.crossing).not.toBeNull();
    expect(c.crossing!.ahead).toBe(true);
    expect(c.crossing!.year).toBeGreaterThan(2027);
    expect(c.end.difference).toBeGreaterThan(0);
  });

  it("finds no crossing when the paths never change sides", () => {
    const baseline = project({ ...base, scenarios: [] });
    expect(comparePaths(baseline, baseline).crossing).toBeNull();
  });
});

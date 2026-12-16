import { describe, expect, it } from "vitest";
import { project } from "../projection/project";
import { migrateHousehold } from "./migrate";
import { liabilityBalanceOn, netWorthOn } from "./net-worth";
import { sampleHousehold } from "./sample";

const sample = sampleHousehold("2026-12-14");

describe("sample household", () => {
  it("is a valid plan that starts on the first of the month", () => {
    expect(sample.startDate).toBe("2026-12-01");
    expect(sample.accounts.length).toBeGreaterThan(5);
  });

  it("has the same figures in Polish, only the names change", () => {
    const polish = sampleHousehold("2026-12-14", "main", "pl");
    expect(polish.name).toBe("Anna i Piotr");
    expect(polish.accounts.map((a) => a.balance)).toEqual(sample.accounts.map((a) => a.balance));
    expect(polish.accounts.map((a) => a.name)).not.toEqual(sample.accounts.map((a) => a.name));
  });

  it("projects 40 years without a shortfall", () => {
    const p = project(sample);
    expect(p.years).toHaveLength(40);
    expect(p.firstShortfallYear).toBeNull();
    expect(p.years.at(-1)!.netWorth.isPositive()).toBe(true);
  });
});

describe("netWorthOn", () => {
  it("adds accounts in PLN, converts dollars and subtracts scheduled loans", () => {
    const nw = netWorthOn(sample, "2026-12-14");
    const usd = nw.accounts.find((a) => a.id === "usd")!;
    expect(usd.inBase!.toFixed()).toBe("9125.00");
    expect(nw.missingRates).toEqual([]);
    expect(nw.netWorth.equals(nw.assets.sub(nw.liabilities))).toBe(true);
    const mortgage = nw.debts.find((d) => d.id === "mortgage")!;
    expect(mortgage.amount.amount.lt(520000)).toBe(true);
    expect(mortgage.amount.amount.gt(450000)).toBe(true);
  });

  it("reports a currency without a rate instead of guessing", () => {
    const nw = netWorthOn({ ...sample, fxRates: [] }, "2026-12-14");
    expect(nw.missingRates).toEqual(["USD"]);
    expect(nw.accounts.find((a) => a.id === "usd")!.inBase).toBeNull();
  });

  it("counts a loan as the full principal until its first instalment", () => {
    const car = sample.liabilities.find((l) => l.id === "car")!;
    expect(liabilityBalanceOn(car, car.loan!.startDate).toFixed()).toBe("64000.00");
  });
});

describe("migrateHousehold", () => {
  it("accepts the current format and refuses a newer one", () => {
    expect(migrateHousehold(JSON.parse(JSON.stringify(sample))).id).toBe("main");
    expect(() => migrateHousehold({ ...sample, version: 99 })).toThrow(/newer WealthLab/);
    expect(() => migrateHousehold("x")).toThrow(/Not a WealthLab plan/);
  });
});

describe("sample household with Polish taxes", () => {
  it("pays taxes, saves into PPK, IKE and IKZE and still has no shortfall", async () => {
    const { taxPluginFor } = await import("../tax/plugin");
    const plugin = taxPluginFor(sample)!;
    const p = project(sample, {
      tax: (i) => plugin.incomeTax(i, sample),
      capitalGainsRate: plugin.capitalGainsRate,
    });
    const y = p.years[1]!;
    expect(y.taxes.isPositive()).toBe(true);
    expect(y.saved.toNumber()).toBeGreaterThan(16800); // IKE 6000 + IKZE 10800 + PPK
    expect(y.netCashFlow.isPositive()).toBe(true);
    expect(p.firstShortfallYear).toBeNull();
  });
});

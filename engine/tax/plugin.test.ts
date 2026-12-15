import { describe, expect, it } from "vitest";
import { type HouseholdInput, parseHousehold } from "../model/household";
import { project } from "../projection/project";
import { genericTax, polishTax, taxPluginFor } from "./plugin";

const plan = (patch: Partial<HouseholdInput>) =>
  parseHousehold({
    version: 1,
    id: "h",
    name: "Test",
    baseCurrency: "PLN",
    startDate: "2026-01-01",
    horizonYears: 1,
    assumptions: { inflation: "0" },
    taxProfile: "pl",
    people: [{ id: "ola", name: "Ola", birthYear: 1990 }],
    accounts: [
      { id: "ror", name: "Konto", kind: "cash", currency: "PLN", balance: "0" },
      {
        id: "ppk",
        name: "PPK",
        kind: "pension",
        wrapper: "ppk",
        currency: "PLN",
        balance: "0",
        ownerId: "ola",
      },
      {
        id: "ikze",
        name: "IKZE",
        kind: "etf",
        wrapper: "ikze",
        currency: "PLN",
        balance: "0",
        ownerId: "ola",
      },
      {
        id: "dep",
        name: "Lokata",
        kind: "savings",
        currency: "PLN",
        balance: "100000",
        annualReturn: "5",
      },
    ],
    flows: [
      {
        id: "pay",
        name: "Pensja",
        kind: "income",
        category: "employment",
        amount: "10000",
        currency: "PLN",
        every: "month",
        growth: "none",
        gross: true,
        ppk: true,
        ownerId: "ola",
      },
      {
        id: "ikze-in",
        name: "Wpłata na IKZE",
        kind: "expense",
        category: "saving",
        amount: "1000",
        currency: "PLN",
        every: "month",
        growth: "none",
        toAccountId: "ikze",
        ownerId: "ola",
      },
    ],
    ...patch,
  });

const run = (h: ReturnType<typeof plan>) => {
  const plugin = taxPluginFor(h)!;
  return project(h, {
    tax: (income) => plugin.incomeTax(income, h),
    capitalGainsRate: plugin.capitalGainsRate,
  }).years[0]!;
};

describe("the Polish plugin inside the projection", () => {
  const y = run(plan({}));

  it("taxes the salary with PPK and the IKZE deduction", () => {
    // base 100548 + 1800 PPK employer − 11304 IKZE (12 000 paid, capped at the limit) = 91044
    // social 16452 + health 9319.32 + scale tax: 91044 × 12 % − 3600 = 7325.28 → 7325
    expect(y.taxes.toFixed()).toBe("33096.32");
  });

  it("moves PPK (both parts) and IKZE savings into their accounts", () => {
    expect(y.accounts["ppk"]).toBe("4200"); // 2400 employee + 1800 employer
    expect(y.accounts["ikze"]).toBe("12000");
    expect(y.saved.toFixed()).toBe("16200.00");
  });

  it("takes 19 % of the deposit's interest", () => {
    expect(y.capitalTax.toFixed()).toBe("950.00"); // 5000 × 19 %
    expect(y.accounts["dep"]).toBe("104050");
  });

  it("puts only what is left after tax, PPK and savings into the main account", () => {
    // 120000 − 33096.32 − 2400 PPK withheld − 12000 IKZE
    expect(y.netCashFlow.toFixed()).toBe("72503.68");
    expect(y.accounts["ror"]).toBe("72503.68");
  });

  it("treats a person without a PPK account as not enrolled", () => {
    const h = plan({});
    const without = run({ ...h, accounts: h.accounts.filter((a) => a.id !== "ppk") });
    expect(without.saved.toFixed()).toBe("12000.00");
    expect(without.taxes.toFixed()).toBe("32880.32"); // 16452 + 9319.32 + 7109 (no employer PPK in the base)
  });
});

describe("profiles", () => {
  it("none means net incomes, generic is one flat rate", () => {
    expect(taxPluginFor(plan({ taxProfile: "none" }))).toBeNull();
    const h = plan({ taxProfile: "generic", assumptions: { inflation: "0", taxRate: "25" } });
    expect(taxPluginFor(h)!.id).toBe("generic");
    expect(run(h).taxes.toFixed()).toBe("30000.00");
    expect(genericTax("0").capitalGainsRate).toBe("0");
    expect(polishTax.years).toContain(2026);
  });
});

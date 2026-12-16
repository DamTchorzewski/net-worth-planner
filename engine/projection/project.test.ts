import { describe, expect, it } from "vitest";
import { type HouseholdInput, parseHousehold } from "../model/household";
import { project } from "./project";

const household = (patch: Partial<HouseholdInput>) =>
  parseHousehold({
    version: 1,
    id: "h",
    name: "Test",
    baseCurrency: "PLN",
    startDate: "2027-01-01",
    horizonYears: 3,
    assumptions: { inflation: "0" },
    ...patch,
  });

const cash = {
  id: "cash",
  name: "Konto",
  kind: "cash",
  currency: "PLN",
  balance: "10000",
} as const;

describe("project", () => {
  it("adds the yearly surplus to the main account", () => {
    const p = project(
      household({
        accounts: [
          cash,
          {
            id: "etf",
            name: "ETF",
            kind: "etf",
            currency: "PLN",
            balance: "100000",
            annualReturn: "5",
          },
        ],
        flows: [
          {
            id: "pay",
            name: "Salary",
            kind: "income",
            amount: "10000",
            currency: "PLN",
            every: "month",
            growth: "none",
          },
          {
            id: "life",
            name: "Living",
            kind: "expense",
            amount: "6000",
            currency: "PLN",
            every: "month",
            growth: "none",
          },
        ],
      }),
    );
    const [y1, y2] = p.years;
    expect(y1!.year).toBe(2027);
    expect(y1!.income.toFixed()).toBe("120000.00");
    expect(y1!.expenses.toFixed()).toBe("72000.00");
    expect(y1!.netCashFlow.toFixed()).toBe("48000.00");
    expect(y1!.growth.toFixed()).toBe("5000.00");
    expect(y1!.accounts["cash"]).toBe("58000");
    expect(y1!.netWorth.toFixed()).toBe("163000.00");
    // Year two: 5 % on 105 000, another 48 000 saved.
    expect(y2!.netWorth.toFixed()).toBe("216250.00");
  });

  it("grows flows with inflation and deflates real net worth", () => {
    const p = project(
      household({
        assumptions: { inflation: "2.5" },
        accounts: [cash],
        flows: [
          {
            id: "pay",
            name: "Salary",
            kind: "income",
            amount: "10000",
            currency: "PLN",
            every: "month",
          },
        ],
      }),
    );
    expect(p.years[1]!.income.toFixed()).toBe("123000.00");
    expect(p.years[2]!.income.toFixed()).toBe("126075.00");
    // 10 000 + 120 000 = 130 000 at the end of 2027, in 2027 money: / 1.025
    expect(p.years[0]!.netWorthReal.toFixed()).toBe("126829.27");
  });

  it("counts only the months a flow is active and starts mid-year", () => {
    const p = project(
      household({
        startDate: "2027-07-01",
        accounts: [cash],
        flows: [
          {
            id: "pay",
            name: "Salary",
            kind: "income",
            amount: "1000",
            currency: "PLN",
            every: "month",
            growth: "none",
            to: "2028-03-31",
          },
        ],
      }),
    );
    expect(p.years[0]!.income.toFixed()).toBe("6000.00");
    expect(p.years[1]!.income.toFixed()).toBe("3000.00");
    expect(p.years[2]!.income.toFixed()).toBe("0.00");
  });

  it("follows the loan schedule for debt service and the balance", () => {
    const p = project(
      household({
        accounts: [{ ...cash, balance: "200000" }],
        liabilities: [
          {
            id: "loan",
            name: "Car",
            kind: "loan",
            currency: "PLN",
            loan: {
              principal: "120000",
              annualRate: "12",
              months: 12,
              type: "decreasing",
              startDate: "2026-12-15",
            },
          },
        ],
      }),
    );
    expect(p.years[0]!.debtService.toFixed()).toBe("127800.00");
    expect(p.years[0]!.interestPaid.toFixed()).toBe("7800.00");
    expect(p.years[0]!.liabilities.toFixed()).toBe("0.00");
    expect(p.years[0]!.netWorth.toFixed()).toBe("72200.00");
  });

  it("converts foreign accounts at the start-date rate", () => {
    const p = project(
      household({
        accounts: [{ id: "eur", name: "EUR", kind: "cash", currency: "EUR", balance: "1000" }],
        fxRates: [{ date: "2026-12-31", base: "EUR", quote: "PLN", rate: "4.25" }],
      }),
    );
    expect(p.years[0]!.assets.toFixed()).toBe("4250.00");
  });

  it("draws a deficit from liquid assets, then reports a shortfall", () => {
    const p = project(
      household({
        accounts: [
          cash,
          { id: "etf", name: "ETF", kind: "etf", currency: "PLN", balance: "20000" },
          {
            id: "ike",
            name: "IKE",
            kind: "etf",
            wrapper: "ike",
            currency: "PLN",
            balance: "50000",
          },
        ],
        flows: [
          {
            id: "life",
            name: "Living",
            kind: "expense",
            amount: "2000",
            currency: "PLN",
            every: "month",
            growth: "none",
          },
        ],
      }),
    );
    expect(p.years[0]!.accounts["cash"]).toBe("0");
    expect(p.years[0]!.accounts["etf"]).toBe("6000");
    expect(p.years[0]!.shortfall).toBe(false);
    expect(p.years[1]!.shortfall).toBe(true);
    expect(p.firstShortfallYear).toBe(2028);
    // IKE is not touched; the uncovered 18 000 shows as debt.
    expect(p.years[1]!.accounts["ike"]).toBe("50000");
    expect(p.years[1]!.accounts["cash"]).toBe("-18000");
  });

  it("applies one-off events and a tax function", () => {
    const p = project(
      household({
        accounts: [cash],
        flows: [
          {
            id: "pay",
            name: "Salary",
            kind: "income",
            amount: "100000",
            currency: "PLN",
            every: "year",
            growth: "none",
            gross: true,
            category: "employment",
          },
        ],
        events: [{ id: "car", name: "Car", date: "2027-05-01", amount: "-30000", currency: "PLN" }],
      }),
      { tax: (inc) => ({ total: inc.byCategory["employment"]!.mul("0.2") }) },
    );
    expect(p.years[0]!.taxes.toFixed()).toBe("20000.00");
    expect(p.years[0]!.events.toFixed()).toBe("-30000.00");
    expect(p.years[0]!.netCashFlow.toFixed()).toBe("50000.00");
  });
});

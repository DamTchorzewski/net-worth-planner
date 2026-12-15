import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Decimal, ZERO } from "../money/decimal";
import { amortise, annuity, compareOverpaymentModes, type LoanParams } from "./amortisation";

const base: LoanParams = {
  principal: "300000",
  currency: "PLN",
  annualRate: "7",
  months: 360,
  type: "equal",
  startDate: "2026-12-15",
};

const principalSum = (rows: { principal: { amount: Decimal } }[]) =>
  rows.reduce((acc, r) => acc.add(r.principal.amount), ZERO);

describe("annuity", () => {
  // Worked examples of the annuity formula A = P·r / (1 − (1 + r)^−n), the instalments printed by every
  // bank calculator for these loans: 300 000 at 7 % for 30 years and 200 000 at 6 % for 30 years.
  it("matches the textbook instalments to the cent", () => {
    const a1 = annuity(new Decimal(300000), new Decimal(7).div(1200), 360);
    expect(a1.toDecimalPlaces(2).toString()).toBe("1995.91");
    const a2 = annuity(new Decimal(200000), new Decimal(6).div(1200), 360);
    expect(a2.toDecimalPlaces(2).toString()).toBe("1199.1");
  });

  it("divides evenly at a zero rate", () => {
    expect(annuity(new Decimal(1200), ZERO, 12).toString()).toBe("100");
  });
});

describe("amortise: equal instalments", () => {
  const s = amortise(base);

  it("charges the annuity every month and repays to zero", () => {
    expect(s.months).toBe(360);
    expect(s.firstPayment.toFixed()).toBe("1995.91");
    expect(s.rows[0]!.interest.toFixed()).toBe("1750.00");
    expect(s.rows[0]!.principal.toFixed()).toBe("245.91");
    expect(s.rows.at(-1)!.balance.toFixed()).toBe("0.00");
    expect(principalSum(s.rows).toString()).toBe("300000");
  });

  it("puts the rounding difference into the last instalment only", () => {
    const payments = new Set(s.rows.slice(0, -1).map((r) => r.payment.toFixed()));
    expect([...payments]).toEqual(["1995.91"]);
    // The rounded instalment (1995.91 vs 1995.9124…) leaves the last one a few złoty lower:
    // 0.0024 PLN a month, compounded over 30 years.
    expect(s.rows.at(-1)!.payment.toFixed()).toBe("1992.36");
  });

  it("totals add up: paid = principal + interest", () => {
    expect(s.totalPaid.sub(s.totalInterest).toFixed()).toBe("300000.00");
  });

  it("schedules instalments on the same day of each month", () => {
    expect(s.rows[0]!.date).toBe("2027-01-15");
    expect(s.rows[1]!.date).toBe("2027-02-15");
    expect(s.lastDate).toBe("2056-12-15");
  });
});

describe("amortise: decreasing instalments", () => {
  // 120 000 at 12 % for 12 months: principal 10 000 a month, interest 1 % of the balance.
  const s = amortise({
    ...base,
    principal: "120000",
    annualRate: "12",
    months: 12,
    type: "decreasing",
  });

  it("repays the same principal and less interest every month", () => {
    expect(s.rows.map((r) => r.principal.toFixed())).toEqual(Array(12).fill("10000.00"));
    expect(s.rows[0]!.payment.toFixed()).toBe("11200.00");
    expect(s.rows[11]!.payment.toFixed()).toBe("10100.00");
    expect(s.totalInterest.toFixed()).toBe("7800.00");
  });
});

describe("amortise: actual/365 interest", () => {
  it("charges interest for the real number of days", () => {
    const s = amortise({ ...base, interest: "actual/365" });
    // 15 Dec → 15 Jan is 31 days: 300 000 × 7 % × 31 / 365 = 1783.56
    expect(s.rows[0]!.interest.toFixed()).toBe("1783.56");
    // 15 Jan → 15 Feb 2027 is 31 days too, on a slightly lower balance.
    expect(s.rows.at(-1)!.balance.toFixed()).toBe("0.00");
    expect(principalSum(s.rows).toString()).toBe("300000");
  });
});

describe("amortise: rate changes", () => {
  it("recomputes the instalment on the remaining balance and term", () => {
    const s = amortise({ ...base, rateChanges: [{ fromMonth: 13, annualRate: "8" }] });
    const balanceAfter12 = s.rows[11]!.balance.amount;
    const expected = annuity(balanceAfter12, new Decimal(8).div(1200), 348).toDecimalPlaces(2);
    expect(s.rows[12]!.payment.toFixed()).toBe(expected.toFixed(2));
    expect(s.rows[12]!.annualRate).toBe("8");
    expect(s.months).toBe(360);
    expect(principalSum(s.rows).toString()).toBe("300000");
  });
});

describe("amortise: overpayments", () => {
  it("in 'shorter' mode keeps the instalment and ends earlier", () => {
    const s = amortise({
      ...base,
      overpayments: [{ month: 12, amount: "50000", mode: "shorter" }],
    });
    expect(s.rows[12]!.payment.toFixed()).toBe("1995.91");
    expect(s.months).toBeLessThan(360);
    expect(s.totalOverpaid.toFixed()).toBe("50000.00");
    expect(principalSum(s.rows).add(s.totalOverpaid.amount).toString()).toBe("300000");
  });

  it("in 'lower' mode keeps the term and lowers the instalment", () => {
    const s = amortise({ ...base, overpayments: [{ month: 12, amount: "50000", mode: "lower" }] });
    expect(s.months).toBe(360);
    expect(s.rows[12]!.payment.amount.lt("1995.91")).toBe(true);
    expect(s.rows.at(-1)!.balance.toFixed()).toBe("0.00");
  });

  it("never overpays more than the balance", () => {
    const s = amortise({
      ...base,
      months: 12,
      principal: "10000",
      overpayments: [{ month: 1, amount: "999999", mode: "shorter" }],
    });
    expect(s.months).toBe(1);
    expect(s.rows[0]!.balance.toFixed()).toBe("0.00");
    expect(principalSum(s.rows).add(s.totalOverpaid.amount).toString()).toBe("10000");
  });

  it("compares both modes: a shorter term saves more interest", () => {
    const c = compareOverpaymentModes(base, { recurring: { amount: "1500", fromMonth: 1 } });
    expect(c.savedShorter.isPositive()).toBe(true);
    expect(c.savedLower.isPositive()).toBe(true);
    expect(c.savedShorter.compare(c.savedLower)).toBe(1);
    expect(c.shorter.months).toBeLessThan(c.lower.months);
  });
});

describe("amortise: shorter term never runs past the plan", () => {
  it("keeps 271 months when a rounded-down instalment meets a tiny overpayment", () => {
    const s = amortise({
      principal: "17364",
      currency: "PLN",
      annualRate: "0",
      months: 271,
      type: "equal",
      interest: "30/360",
      startDate: "2026-01-31",
      overpayments: [{ month: 1, amount: "1", mode: "shorter" }],
    });
    expect(s.months).toBe(271);
    expect(s.rows.at(-1)!.balance.isZero()).toBe(true);
  });
});

describe("amortise: invariants (property)", () => {
  const params = fc.record({
    principal: fc.integer({ min: 1_000, max: 3_000_000 }).map(String),
    annualRate: fc.integer({ min: 0, max: 2500 }).map((x) => String(x / 100)),
    months: fc.integer({ min: 1, max: 420 }),
    type: fc.constantFrom("equal" as const, "decreasing" as const),
    interest: fc.constantFrom("30/360" as const, "actual/365" as const),
    over: fc.option(
      fc.record({
        month: fc.integer({ min: 1, max: 60 }),
        amount: fc.integer({ min: 1, max: 500_000 }).map(String),
        mode: fc.constantFrom("shorter" as const, "lower" as const),
      }),
      { nil: undefined },
    ),
  });

  it("repays exactly the principal, never goes negative, never exceeds the term", () => {
    fc.assert(
      fc.property(params, (p) => {
        const s = amortise({
          principal: p.principal,
          currency: "PLN",
          annualRate: p.annualRate,
          months: p.months,
          type: p.type,
          interest: p.interest,
          startDate: "2026-01-31",
          overpayments: p.over ? [p.over] : [],
        });
        const repaid = principalSum(s.rows).add(s.totalOverpaid.amount);
        return (
          repaid.eq(p.principal) &&
          s.rows.at(-1)!.balance.isZero() &&
          s.rows.every((r) => !r.balance.isNegative() && !r.interest.isNegative()) &&
          s.months <= p.months
        );
      }),
      { numRuns: 300 },
    );
  });
});

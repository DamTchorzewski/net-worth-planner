import { describe, expect, it } from "vitest";
import type { SimAccount, SimInput } from "./inputs";
import { safeWithdrawalRate } from "./withdrawal";

function input(accounts: Partial<SimAccount>[]): SimInput {
  return {
    years: [2026],
    firstFraction: 1,
    accounts: accounts.map((a, i) => ({
      id: `a${i}`,
      start: 100_000,
      mean: 0.05,
      volatility: 0,
      marketClass: 2,
      taxedYearly: false,
      liquidRank: 0,
      ...a,
    })),
    deposits: [[]],
    net: [0],
    liabilities: [0],
    deflator: [1],
    capitalGainsRate: 0.19,
    mainIndex: 0,
    goal: null,
    shocks: [],
  };
}

const options = { seed: 2026, model: "normal" as const, paths: 500, inflation: 0 };

describe("safeWithdrawalRate", () => {
  it("equals the annuity rate when markets do not move", () => {
    // 30 withdrawals at each year's end that use up 1 at a 4 % real return: g / (1 − (1 + g)^−30).
    const g = 0.04;
    const r = safeWithdrawalRate(input([{ mean: g }]), options)!;
    expect(r.rate).toBeCloseTo(g / (1 - (1 + g) ** -30), 3);
    expect(r.years).toBe(30);
    expect(r.confidence).toBe(0.9);
  });

  it("is one over the years at a zero real return (inflation eats the nominal return)", () => {
    const r = safeWithdrawalRate(input([{ mean: 0.03 }]), { ...options, inflation: 0.03 })!;
    expect(r.rate).toBeCloseTo(1 / 30, 3);
  });

  it("falls as volatility rises and as the required confidence rises", () => {
    const calm = safeWithdrawalRate(input([{ volatility: 0.05 }]), options)!.rate;
    const wild = safeWithdrawalRate(input([{ volatility: 0.25 }]), options)!.rate;
    expect(wild).toBeLessThan(calm);
    const sure = safeWithdrawalRate(input([{ volatility: 0.16 }]), {
      ...options,
      confidence: 0.99,
    })!.rate;
    const likely = safeWithdrawalRate(input([{ volatility: 0.16 }]), {
      ...options,
      confidence: 0.5,
    })!.rate;
    expect(sure).toBeLessThan(likely);
  });

  it("repeats exactly for one seed and differs for another", () => {
    const a = safeWithdrawalRate(input([{ volatility: 0.16 }]), options)!.rate;
    const b = safeWithdrawalRate(input([{ volatility: 0.16 }]), options)!.rate;
    const c = safeWithdrawalRate(input([{ volatility: 0.16 }]), { ...options, seed: 7 })!.rate;
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });

  it("leaves real estate out and has no rate without investments", () => {
    const withHouse = safeWithdrawalRate(
      input([{ mean: 0.04 }, { mean: 0.2, marketClass: 3, start: 1_000_000 }]),
      options,
    )!.rate;
    const alone = safeWithdrawalRate(input([{ mean: 0.04 }]), options)!.rate;
    expect(withHouse).toBe(alone);
    expect(safeWithdrawalRate(input([{ marketClass: 3 }]), options)).toBeNull();
    expect(safeWithdrawalRate(input([{ start: 0 }]), options)).toBeNull();
  });
});

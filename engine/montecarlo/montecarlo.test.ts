import { describe, expect, it } from "vitest";
import type { Household } from "../model/household";
import { sampleHousehold } from "../model/sample";
import { project, type Projection } from "../projection/project";
import { taxPluginFor } from "../tax/plugin";
import { DEFAULT_CORRELATION, DEFAULT_VOLATILITY } from "./defaults";
import { simInput } from "./inputs";
import { cholesky, normalSource, pathRandom, studentT } from "./random";
import { simulate, slices, summarize } from "./simulate";
import { stressCases, verdict } from "./stress";

const household = { ...sampleHousehold("2026-12-15"), scenarios: [] };
function taxed(h: Household): Projection {
  const plugin = taxPluginFor(h)!;
  return project(h, {
    tax: (i) => plugin.incomeTax(i, h),
    capitalGainsRate: plugin.capitalGainsRate,
  });
}
const projection = taxed(household);
const zeroVol = Object.fromEntries(Object.keys(DEFAULT_VOLATILITY).map((k) => [k, 0]));

describe("random numbers", () => {
  it("normal draws have mean 0 and standard deviation 1", () => {
    const normal = normalSource(pathRandom(7, 0));
    let sum = 0;
    let sq = 0;
    const n = 200_000;
    for (let i = 0; i < n; i++) {
      const z = normal();
      sum += z;
      sq += z * z;
    }
    expect(Math.abs(sum / n)).toBeLessThan(0.01);
    expect(Math.abs(Math.sqrt(sq / n) - 1)).toBeLessThan(0.01);
  });

  it("the fat-tailed model has unit variance and heavier tails", () => {
    const normal = normalSource(pathRandom(11, 3));
    const n = 200_000;
    let sq = 0;
    let beyond3 = 0;
    for (let i = 0; i < n; i++) {
      const t = studentT(normal, 5);
      sq += t * t;
      if (Math.abs(t) > 3) beyond3++;
    }
    expect(Math.abs(sq / n - 1)).toBeLessThan(0.05);
    // A normal variable is beyond 3 sd 0.27 % of the time; a unit-variance t(5) about 1 %.
    expect(beyond3 / n).toBeGreaterThan(0.006);
  });

  it("streams depend on the seed and the path, not on the order they are made", () => {
    const a = pathRandom(42, 5);
    pathRandom(42, 6)();
    const b = pathRandom(42, 5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(pathRandom(43, 5)()).not.toBe(pathRandom(42, 5)());
  });

  it("factorises the default correlation and rejects an impossible one", () => {
    const l = cholesky(DEFAULT_CORRELATION);
    for (let i = 0; i < l.length; i++) {
      for (let j = 0; j < l.length; j++) {
        let v = 0;
        for (let k = 0; k < l.length; k++) v += l[i]![k]! * l[j]![k]!;
        expect(v).toBeCloseTo(DEFAULT_CORRELATION[i]![j]!, 10);
      }
    }
    expect(() =>
      cholesky([
        [1, 0.9, 0.9],
        [0.9, 1, -0.9],
        [0.9, -0.9, 1],
      ]),
    ).toThrow(RangeError);
  });
});

describe("simulate", () => {
  it("with zero volatility every path is the deterministic projection", () => {
    const input = simInput(household, projection, 0.19, { volatility: zeroVol });
    const chunk = simulate(input, { seed: 1, model: "normal", from: 0, to: 3 });
    const years = input.years.length;
    for (let y = 0; y < years; y++) {
      const expected = projection.years[y]!.netWorth.toNumber();
      for (let p = 0; p < 3; p++) {
        expect(Math.abs(chunk.netWorth[p * years + y]! - expected)).toBeLessThan(1);
      }
    }
    const s = summarize(input, [chunk]);
    expect(s.success).toBe(1);
  });

  it("is reproducible and independent of how paths are split between workers", () => {
    const input = simInput(household, projection, 0.19);
    const one = summarize(input, [simulate(input, { seed: 9, model: "normal", from: 0, to: 400 })]);
    const parts = slices(400, 3).map((s) => simulate(input, { seed: 9, model: "normal", ...s }));
    const many = summarize(input, parts.reverse());
    expect(many.bands.p50).toEqual(one.bands.p50);
    expect(many.success).toBe(one.success);
    const other = summarize(input, [
      simulate(input, { seed: 10, model: "normal", from: 0, to: 400 }),
    ]);
    expect(other.bands.p50).not.toEqual(one.bands.p50);
  });

  it("orders the percentiles and puts the median near the projection", () => {
    const input = simInput(household, projection, 0.19);
    const s = summarize(input, [simulate(input, { seed: 3, model: "normal", from: 0, to: 2000 })]);
    for (let y = 0; y < s.years.length; y++) {
      const b = s.bands;
      expect(b.p10[y]!).toBeLessThanOrEqual(b.p25[y]!);
      expect(b.p25[y]!).toBeLessThanOrEqual(b.p50[y]!);
      expect(b.p50[y]!).toBeLessThanOrEqual(b.p75[y]!);
      expect(b.p75[y]!).toBeLessThanOrEqual(b.p90[y]!);
    }
    // Volatility drag pulls the median below the deterministic line, but not by half.
    const end = projection.years.at(-1)!.netWorth.toNumber();
    expect(s.endMedian).toBeLessThan(end * 1.05);
    expect(s.endMedian).toBeGreaterThan(end * 0.5);
    expect(s.goal).not.toBeNull();
    expect(s.worst.length).toBe(s.years.length);
  });

  it("reports running out of money and the year it happens", () => {
    const broke: Household = {
      ...household,
      flows: [
        ...household.flows,
        {
          id: "spend",
          name: "Spend",
          kind: "expense",
          category: "other",
          amount: "30000",
          currency: "PLN",
          every: "month",
          growth: "none",
          growthRate: "0",
          gross: false,
          ppk: false,
        },
      ],
    };
    const input = simInput(broke, taxed(broke), 0.19);
    const s = summarize(input, [simulate(input, { seed: 5, model: "normal", from: 0, to: 300 })]);
    expect(s.success).toBeLessThan(0.5);
    expect(s.ruinYear).not.toBeNull();
    expect(verdict(s.success)).toBe("at-risk");
  });

  it("runs 10 000 paths over 50 years in under 3 seconds on one thread", () => {
    const long = { ...household, horizonYears: 50 };
    const input = simInput(long, taxed(long), 0.19);
    const t = performance.now();
    const s = summarize(input, [
      simulate(input, { seed: 1, model: "fat-tailed", from: 0, to: 10_000 }),
    ]);
    const ms = performance.now() - t;
    expect(s.paths).toBe(10_000);
    expect(s.years.length).toBe(50);
    expect(ms).toBeLessThan(3000);
  });
});

describe("stress tests", () => {
  const cases = Object.fromEntries(stressCases(household).map((c) => [c.id, c]));

  it("a crash lowers the median path", () => {
    const base = simInput(household, projection, 0.19);
    const crash = simInput(household, projection, 0.19, { shocks: cases["crash"]!.shocks });
    const a = summarize(base, [simulate(base, { seed: 2, model: "normal", from: 0, to: 500 })]);
    const b = summarize(crash, [simulate(crash, { seed: 2, model: "normal", from: 0, to: 500 })]);
    expect(b.bands.p50[2]!).toBeLessThan(a.bands.p50[2]!);
  });

  it("higher rates raise the loan payments", () => {
    const p = taxed(cases["rates"]!.household);
    expect(p.years[1]!.debtService.toNumber()).toBeGreaterThan(
      projection.years[1]!.debtService.toNumber(),
    );
  });

  it("a job loss removes six months of the largest income in the first full year", () => {
    const p = taxed(cases["job-loss"]!.household);
    const lost = projection.years[1]!.income.toNumber() - p.years[1]!.income.toNumber();
    expect(lost).toBeCloseTo(6 * 16000 * 1.04, -1);
    expect(p.years[2]!.income.toNumber()).toBeCloseTo(projection.years[2]!.income.toNumber(), 0);
  });

  it("a price shock raises indexed living costs by a tenth from the first full year", () => {
    const p = taxed(cases["inflation"]!.household);
    expect(p.years[0]!.expenses.toNumber()).toBeCloseTo(
      projection.years[0]!.expenses.toNumber(),
      2,
    );
    const indexed = household.flows
      .filter((f) => f.kind === "expense" && f.growth === "inflation" && !f.toAccountId)
      .reduce((sum, f) => sum + Number(f.amount) * (f.every === "month" ? 12 : 1), 0);
    const extra = p.years[1]!.expenses.toNumber() - projection.years[1]!.expenses.toNumber();
    expect(extra).toBeCloseTo(indexed * 0.1 * 1.03, -1);
    expect(p.years[1]!.income.toNumber()).toBe(projection.years[1]!.income.toNumber());
  });

  it("gives verdicts by the share of paths that hold", () => {
    expect([verdict(0.9), verdict(0.7), verdict(0.4)]).toEqual(["safe", "caution", "at-risk"]);
  });
});

describe("runStressTests", () => {
  it("runs every case from the household alone, the way the worker does", async () => {
    const { runStressTests } = await import("./stress-run");
    const results = runStressTests(household, { paths: 200, seed: 1, model: "normal" });
    expect(results.map((r) => r.id)).toEqual(["crash", "rates", "inflation", "job-loss"]);
    for (const r of results) {
      expect(r.success).toBeGreaterThanOrEqual(0);
      expect(r.success).toBeLessThanOrEqual(1);
      expect(r.verdict).toBe(verdict(r.success));
    }
  });
});

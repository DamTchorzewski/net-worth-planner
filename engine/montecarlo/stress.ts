import type { Flow, Household } from "../model/household";
import { parseIsoDate, toIso } from "../time/dates";
import { MARKET_CLASSES } from "./defaults";
import type { MarketShock } from "./inputs";

export const STRESS_TESTS = ["crash", "rates", "inflation", "job-loss"] as const;
export type StressTest = (typeof STRESS_TESTS)[number];

export interface StressCase {
  id: StressTest;
  /** The household the deterministic projection runs on (changed for rates, inflation, job loss). */
  household: Household;
  /** Market returns forced on top of the random draws (the crash). */
  shocks: MarketShock[];
}

const cls = (name: (typeof MARKET_CLASSES)[number]) => MARKET_CLASSES.indexOf(name);

/**
 * The presets of the stress test, each applied to the plan as it is:
 * - crash: shares fall 40 % (crypto 60 %, property 15 %) in the first full year;
 * - rates: every loan's rate is 3 percentage points higher from the plan's start;
 * - inflation: prices jump, so costs that follow inflation are 10 % higher from the first full year
 *   on, while pay does not follow (a lasting 4 points more inflation would also index the costs for
 *   decades, which says more about the assumption than about the plan);
 * - job loss: the largest income stops for the first six months of the first full year.
 */
export function stressCases(h: Household): StressCase[] {
  const start = parseIsoDate(h.startDate);
  const firstFull = start.m === 1 ? 0 : 1;
  return [
    {
      id: "crash",
      household: h,
      shocks: [
        { yearIndex: firstFull, marketClass: cls("equity"), return: -0.4 },
        { yearIndex: firstFull, marketClass: cls("crypto"), return: -0.6 },
        { yearIndex: firstFull, marketClass: cls("property"), return: -0.15 },
        { yearIndex: firstFull, marketClass: cls("other"), return: -0.25 },
      ],
    },
    { id: "rates", household: higherRates(h, 3), shocks: [] },
    { id: "inflation", household: priceShock(h, start.y + firstFull, 0.1), shocks: [] },
    { id: "job-loss", household: pauseLargestIncome(h, start.y + firstFull), shocks: [] },
  ];
}

function higherRates(h: Household, points: number): Household {
  const plan = parseIsoDate(h.startDate);
  return {
    ...h,
    liabilities: h.liabilities.map((l) => {
      if (!l.loan) return l;
      const s = parseIsoDate(l.loan.startDate);
      const fromMonth = Math.max(1, (plan.y - s.y) * 12 + (plan.m - s.m) + 1);
      // Rate changes already planned keep their shape, shifted up by the same points.
      const changes = l.loan.rateChanges.map((c) => ({
        ...c,
        annualRate: String(Number(c.annualRate) + points),
      }));
      const current = [...l.loan.rateChanges]
        .filter((c) => c.fromMonth <= fromMonth)
        .sort((a, b) => b.fromMonth - a.fromMonth)[0]?.annualRate;
      const base = Number(current ?? l.loan.annualRate);
      return {
        ...l,
        loan: {
          ...l.loan,
          rateChanges: [
            ...changes.filter((c) => c.fromMonth > fromMonth),
            { fromMonth, annualRate: String(base + points) },
          ].sort((a, b) => a.fromMonth - b.fromMonth),
        },
      };
    }),
  };
}

/** Costs indexed to inflation jump by `jump` from 1 January of `year`; savings into accounts do not. */
function priceShock(h: Household, year: number, jump: number): Household {
  const from = toIso(year, 1, 1);
  const hit = (f: Flow) =>
    f.kind === "expense" && f.growth === "inflation" && !f.toAccountId && (!f.to || f.to >= from);
  return {
    ...h,
    flows: h.flows.flatMap((f) => {
      if (!hit(f)) return [f];
      const after: Flow = {
        ...f,
        id: `${f.id}~shock`,
        amount: (Number(f.amount) * (1 + jump)).toFixed(2),
        from: f.from && f.from > from ? f.from : from,
      };
      if (f.from && f.from >= from) return [after];
      return [{ ...f, to: toIso(year - 1, 12, 31) }, after];
    }),
  };
}

function monthlyValue(f: Flow): number {
  return Number(f.amount) / (f.every === "month" ? 1 : 12);
}

function pauseLargestIncome(h: Household, year: number): Household {
  const incomes = h.flows.filter((f) => f.kind === "income" && f.every === "month");
  const largest = incomes.sort((a, b) => monthlyValue(b) - monthlyValue(a))[0];
  if (!largest) return h;
  const before: Flow = { ...largest, to: toIso(year - 1, 12, 31) };
  const resume = toIso(year, 7, 1);
  const after: Flow = {
    ...largest,
    id: `${largest.id}~resumed`,
    from: largest.from && largest.from > resume ? largest.from : resume,
  };
  const keepBefore = !largest.from || largest.from <= before.to!;
  return {
    ...h,
    flows: h.flows.flatMap((f) =>
      f.id === largest.id ? [...(keepBefore ? [before] : []), after] : [f],
    ),
  };
}

export type Verdict = "safe" | "caution" | "at-risk";

/** Safe from 85 % of paths holding, at risk below 60 %. */
export function verdict(success: number): Verdict {
  return success >= 0.85 ? "safe" : success >= 0.6 ? "caution" : "at-risk";
}

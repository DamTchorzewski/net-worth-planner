import type { Household } from "../model/household";
import { liquidAccounts, INTEREST_KINDS, type Projection } from "../projection/project";
import { parseIsoDate } from "../time/dates";
import { CLASS_OF, DEFAULT_VOLATILITY, MARKET_CLASSES } from "./defaults";

/** One account as the simulation sees it: plain numbers in the base currency. */
export interface SimAccount {
  id: string;
  start: number;
  /** Expected yearly return, as a fraction (0.05 = 5 %). */
  mean: number;
  /** Yearly volatility, as a fraction. */
  volatility: number;
  /** Index into MARKET_CLASSES: accounts of a class share one shock per year. */
  marketClass: number;
  /** Interest taxed every year (Belka on deposits and bonds outside IKE/IKZE/PPK). */
  taxedYearly: boolean;
  /** Position in the order a deficit draws on liquid money; -1 = not liquid. */
  liquidRank: number;
}

/** A forced return for one class in one year, on top of (instead of) the random draw. */
export interface MarketShock {
  yearIndex: number;
  marketClass: number;
  /** The year's return of the class, as a fraction (-0.4 = a 40 % fall). */
  return: number;
}

/**
 * Everything a Monte Carlo run needs, converted once from the deterministic projection (ADR 0002):
 * cash flows, deposits, loans and taxes stay as the projection computed them; only market returns
 * become random. Structured-cloneable, so it can be posted to a worker.
 */
export interface SimInput {
  years: number[];
  /** The share of the first year the plan covers (it starts in its start month). */
  firstFraction: number;
  accounts: SimAccount[];
  /** deposits[yearIndex][accountIndex]. */
  deposits: number[][];
  /** The year's net cash flow after deposits: to the main account, or drawn from liquid money. */
  net: number[];
  liabilities: number[];
  /** (1 + inflation)^(i + 1), to show results in today's money. */
  deflator: number[];
  capitalGainsRate: number;
  mainIndex: number;
  goal: { target: number; yearIndex: number } | null;
  shocks: MarketShock[];
}

export interface SimSettings {
  /** Volatility by asset kind in percent; missing kinds use DEFAULT_VOLATILITY. */
  volatility?: Partial<Record<keyof typeof DEFAULT_VOLATILITY, number>>;
  shocks?: MarketShock[];
}

export function simInput(
  household: Household,
  projection: Projection,
  capitalGainsRate = 0,
  settings: SimSettings = {},
): SimInput {
  const accounts = household.accounts;
  const index = new Map(accounts.map((a, i) => [a.id, i]));
  const liquid = liquidAccounts(accounts, projection.mainAccountId);
  const rank = new Map(liquid.map((a, i) => [a.id, i]));
  const goal = household.goals.find((g) => g.currency === household.baseCurrency);
  const goalYear = goal ? parseIsoDate(goal.date).y : null;
  const goalIndex = goalYear === null ? -1 : projection.years.findIndex((y) => y.year === goalYear);
  const inflation = Number(household.assumptions.inflation) / 100;
  return {
    years: projection.years.map((y) => y.year),
    firstFraction: (13 - parseIsoDate(household.startDate).m) / 12,
    accounts: accounts.map((a) => ({
      id: a.id,
      start: Number(projection.startBalances[a.id] ?? 0),
      mean: Number(a.annualReturn) / 100,
      volatility: (settings.volatility?.[a.kind] ?? DEFAULT_VOLATILITY[a.kind]) / 100,
      marketClass: MARKET_CLASSES.indexOf(CLASS_OF[a.kind]),
      taxedYearly: a.wrapper === "none" && INTEREST_KINDS.includes(a.kind),
      liquidRank: rank.get(a.id) ?? -1,
    })),
    deposits: projection.years.map((y) => accounts.map((a) => Number(y.deposits[a.id] ?? 0))),
    net: projection.years.map((y) => y.netCashFlow.toNumber()),
    liabilities: projection.years.map((y) => y.liabilities.toNumber()),
    deflator: projection.years.map((_, i) => (1 + inflation) ** (i + 1)),
    capitalGainsRate,
    mainIndex: projection.mainAccountId ? (index.get(projection.mainAccountId) ?? -1) : -1,
    goal: goal && goalIndex >= 0 ? { target: Number(goal.target), yearIndex: goalIndex } : null,
    shocks: settings.shocks ?? [],
  };
}

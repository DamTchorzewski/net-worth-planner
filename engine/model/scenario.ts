import type { Projection } from "../projection/project";
import type { Household, Scenario } from "./household";

type Collection = "accounts" | "liabilities" | "flows" | "events";
export const SCENARIO_COLLECTIONS: readonly Collection[] = [
  "accounts",
  "liabilities",
  "flows",
  "events",
];

/** A new path with no differences yet: it projects exactly like the baseline. */
export function forkScenario(id: string, name: string): Scenario {
  return {
    id,
    name,
    note: "",
    upserts: { accounts: [], liabilities: [], flows: [], events: [] },
    removed: { accounts: [], liabilities: [], flows: [], events: [] },
    assumptions: {},
  };
}

function overlay<T extends { id: string }>(
  base: readonly T[],
  upserts: readonly T[],
  removed: readonly string[],
): T[] {
  const replaced = new Map(upserts.map((x) => [x.id, x]));
  const gone = new Set(removed);
  const out = base.filter((x) => !gone.has(x.id)).map((x) => replaced.get(x.id) ?? x);
  const known = new Set(base.map((x) => x.id));
  for (const x of upserts) if (!known.has(x.id) && !gone.has(x.id)) out.push(x);
  return out;
}

/**
 * The household as the path sees it: the baseline with the path's items replaced, added and removed
 * and its assumption overrides. References to removed accounts are cleared like a removal in the
 * baseline would clear them. The result has no scenarios of its own.
 */
export function applyScenario(base: Household, s: Scenario): Household {
  const accounts = overlay(base.accounts, s.upserts.accounts, s.removed.accounts);
  const ids = new Set(accounts.map((a) => a.id));
  const mainAccountId =
    base.assumptions.mainAccountId && ids.has(base.assumptions.mainAccountId)
      ? base.assumptions.mainAccountId
      : undefined;
  return {
    ...base,
    accounts,
    liabilities: overlay(base.liabilities, s.upserts.liabilities, s.removed.liabilities).map((l) =>
      l.securedBy && !ids.has(l.securedBy) ? { ...l, securedBy: undefined } : l,
    ),
    flows: overlay(base.flows, s.upserts.flows, s.removed.flows).map((f) =>
      f.toAccountId && !ids.has(f.toAccountId) ? { ...f, toAccountId: undefined } : f,
    ),
    events: overlay(base.events, s.upserts.events, s.removed.events),
    assumptions: {
      ...base.assumptions,
      mainAccountId,
      ...(s.assumptions.inflation !== undefined ? { inflation: s.assumptions.inflation } : {}),
      ...(s.assumptions.taxRate !== undefined ? { taxRate: s.assumptions.taxRate } : {}),
    },
    taxProfile: s.taxProfile ?? base.taxProfile,
    scenarios: [],
  };
}

/** Puts an item into the path (added or replaced) and un-removes it. */
export function scenarioUpsert<C extends Collection>(
  s: Scenario,
  collection: C,
  item: Scenario["upserts"][C][number],
): Scenario {
  const list = s.upserts[collection] as { id: string }[];
  const next = list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item];
  return {
    ...s,
    upserts: { ...s.upserts, [collection]: next },
    removed: { ...s.removed, [collection]: s.removed[collection].filter((x) => x !== item.id) },
  };
}

/** Takes an item out of the path; an item the baseline has is marked removed. */
export function scenarioRemove(
  s: Scenario,
  collection: Collection,
  itemId: string,
  inBaseline: boolean,
): Scenario {
  return {
    ...s,
    upserts: {
      ...s.upserts,
      [collection]: (s.upserts[collection] as { id: string }[]).filter((x) => x.id !== itemId),
    },
    removed: {
      ...s.removed,
      [collection]: inBaseline
        ? [...new Set([...s.removed[collection], itemId])]
        : s.removed[collection].filter((x) => x !== itemId),
    },
  };
}

/** Drops the path's own version of an item, so it follows the baseline again. */
export function scenarioRevert(s: Scenario, collection: Collection, itemId: string): Scenario {
  return {
    ...s,
    upserts: {
      ...s.upserts,
      [collection]: (s.upserts[collection] as { id: string }[]).filter((x) => x.id !== itemId),
    },
    removed: { ...s.removed, [collection]: s.removed[collection].filter((x) => x !== itemId) },
  };
}

/** How many items and settings the path changes. */
export function scenarioChangeCount(s: Scenario): number {
  let n = 0;
  for (const c of SCENARIO_COLLECTIONS) n += s.upserts[c].length + s.removed[c].length;
  if (s.assumptions.inflation !== undefined) n++;
  if (s.assumptions.taxRate !== undefined) n++;
  if (s.taxProfile !== undefined) n++;
  return n;
}

export interface PathComparison {
  /** Net worth difference (path − baseline) after n years, for each n asked that the plan covers. */
  at: { years: number; year: number; path: number; baseline: number; difference: number }[];
  /** The difference in the last year of the plan. */
  end: { year: number; difference: number };
  /** The first year the path pulls ahead of the baseline after being behind (or the reverse). */
  crossing: { year: number; ahead: boolean } | null;
  /** Every change of the lead, in order. */
  crossings: { year: number; ahead: boolean }[];
}

/**
 * Compares a path's projection with the baseline's, in the base currency. Numbers are plain floats
 * here: they are differences for a table and a chart, not a ledger.
 */
export function comparePaths(
  baseline: Projection,
  path: Projection,
  horizons: readonly number[] = [5, 10, 20],
): PathComparison {
  const n = Math.min(baseline.years.length, path.years.length);
  const diff = (i: number) =>
    path.years[i]!.netWorth.toNumber() - baseline.years[i]!.netWorth.toNumber();
  const at = horizons
    .filter((h) => h <= n)
    .map((h) => ({
      years: h,
      year: baseline.years[h - 1]!.year,
      path: path.years[h - 1]!.netWorth.toNumber(),
      baseline: baseline.years[h - 1]!.netWorth.toNumber(),
      difference: diff(h - 1),
    }));
  // Only a flip from one side to the other counts; starting level (both equal) is not a crossing.
  const crossings: PathComparison["crossings"] = [];
  let side = 0;
  for (let i = 0; i < n; i++) {
    const now = Math.sign(Math.round(diff(i)));
    if (now === 0) continue;
    if (side !== 0 && now !== side)
      crossings.push({ year: baseline.years[i]!.year, ahead: now > 0 });
    side = now;
  }
  const crossing = crossings[0] ?? null;
  return {
    at,
    end:
      n > 0
        ? { year: baseline.years[n - 1]!.year, difference: diff(n - 1) }
        : { year: 0, difference: 0 },
    crossing,
    crossings,
  };
}

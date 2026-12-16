import { DEFAULT_CORRELATION, FAT_TAIL_DF, MARKET_CLASSES } from "./defaults";
import type { SimInput } from "./inputs";
import { cholesky, normalSource, pathRandom, studentT } from "./random";

export type ReturnModel = "normal" | "fat-tailed";

export interface SimOptions {
  seed: number;
  model: ReturnModel;
  /** Paths [from, to) of the run; a worker gets a slice, the main thread can run them all. */
  from: number;
  to: number;
  correlation?: readonly (readonly number[])[];
}

export interface SimChunk {
  from: number;
  to: number;
  /** Net worth at the end of each year, path-major: netWorth[(path − from) × years + yearIndex]. */
  netWorth: Float64Array;
  /** The year index liquid money first ran out, or -1. */
  ruin: Int16Array;
}

/**
 * Simulates paths of the plan with random market returns. Each year mirrors the deterministic
 * projection exactly (growth on the start balance, Belka on taxed interest, deposits, then the net
 * cash flow to the main account or drawn from liquid money in the same order), so with zero
 * volatility every path equals the projection.
 */
export function simulate(input: SimInput, options: SimOptions): SimChunk {
  const years = input.years.length;
  const n = input.accounts.length;
  const classes = MARKET_CLASSES.length;
  const l = cholesky(options.correlation ?? DEFAULT_CORRELATION);
  const liquid = input.accounts
    .map((a, i) => ({ i, rank: a.liquidRank }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.i);
  const shocks = new Map<number, number>();
  for (const s of input.shocks) shocks.set(s.yearIndex * classes + s.marketClass, s.return);

  const count = options.to - options.from;
  const netWorth = new Float64Array(count * years);
  const ruin = new Int16Array(count).fill(-1);
  const balance = new Float64Array(n);
  const z = new Float64Array(classes);
  const shock = new Float64Array(classes);

  for (let p = 0; p < count; p++) {
    const normal = normalSource(pathRandom(options.seed, options.from + p));
    const draw = options.model === "fat-tailed" ? () => studentT(normal, FAT_TAIL_DF) : normal;
    for (let a = 0; a < n; a++) balance[a] = input.accounts[a]!.start;

    for (let y = 0; y < years; y++) {
      const fraction = y === 0 ? input.firstFraction : 1;
      const scale = Math.sqrt(fraction);
      // Correlated class shocks: z = L · e.
      for (let c = 0; c < classes; c++) z[c] = draw();
      for (let c = classes - 1; c >= 0; c--) {
        let sum = 0;
        const row = l[c]!;
        for (let k = 0; k <= c; k++) sum += row[k]! * z[k]!;
        shock[c] = sum;
      }

      const deposits = input.deposits[y]!;
      for (let a = 0; a < n; a++) {
        const acc = input.accounts[a]!;
        const forced = shocks.get(y * classes + acc.marketClass);
        const r =
          forced !== undefined
            ? forced
            : acc.mean * fraction + acc.volatility * scale * shock[acc.marketClass]!;
        const start = balance[a]!;
        let g = start * Math.max(r, -1);
        if (g > 0 && acc.taxedYearly) g -= g * input.capitalGainsRate;
        balance[a] = start + g + deposits[a]!;
      }

      const net = input.net[y]!;
      if (net >= 0) {
        if (input.mainIndex >= 0) balance[input.mainIndex] = balance[input.mainIndex]! + net;
      } else {
        let need = -net;
        for (const a of liquid) {
          if (need <= 0) break;
          const available = balance[a]!;
          if (available <= 0) continue;
          const take = Math.min(available, need);
          balance[a] = available - take;
          need -= take;
        }
        if (need > 1e-6) {
          if (ruin[p] === -1) ruin[p] = y;
          if (input.mainIndex >= 0) balance[input.mainIndex] = balance[input.mainIndex]! - need;
        }
      }

      let assets = 0;
      for (let a = 0; a < n; a++) assets += balance[a]!;
      netWorth[p * years + y] = assets - input.liabilities[y]!;
    }
  }
  return { from: options.from, to: options.to, netWorth, ruin };
}

export interface SimSummary {
  paths: number;
  years: number[];
  /** Net worth percentiles by year: p10, p25, p50, p75, p90 (nominal). */
  bands: { p10: number[]; p25: number[]; p50: number[]; p75: number[]; p90: number[] };
  /** The path with the lowest final net worth. */
  worst: number[];
  /** Share of paths whose liquid money never ran out. */
  success: number;
  /** Share that reached the plan's first goal in its year without running out first; null = no goal. */
  goal: number | null;
  /** Median year money runs out among the paths where it does; null when none does. */
  ruinYear: number | null;
  endMedian: number;
  endP10: number;
  /** Median final net worth in today's money. */
  endMedianReal: number;
}

/** Joins worker chunks (any order) and turns them into percentiles and probabilities. */
export function summarize(input: SimInput, chunks: readonly SimChunk[]): SimSummary {
  const years = input.years.length;
  const sorted = [...chunks].sort((a, b) => a.from - b.from);
  const paths = sorted.reduce((s, c) => s + (c.to - c.from), 0);
  const column = new Float64Array(paths);
  const bands = {
    p10: [] as number[],
    p25: [] as number[],
    p50: [] as number[],
    p75: [] as number[],
    p90: [] as number[],
  };
  const at = (values: Float64Array, q: number) => {
    const pos = (values.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return values[lo]! + (values[hi]! - values[lo]!) * (pos - lo);
  };
  for (let y = 0; y < years; y++) {
    let k = 0;
    for (const c of sorted) {
      const count = c.to - c.from;
      for (let p = 0; p < count; p++) column[k++] = c.netWorth[p * years + y]!;
    }
    column.sort();
    bands.p10.push(at(column, 0.1));
    bands.p25.push(at(column, 0.25));
    bands.p50.push(at(column, 0.5));
    bands.p75.push(at(column, 0.75));
    bands.p90.push(at(column, 0.9));
  }

  let ruined = 0;
  let reached = 0;
  const ruinYears: number[] = [];
  let worstValue = Infinity;
  let worst: number[] = [];
  for (const c of sorted) {
    const count = c.to - c.from;
    for (let p = 0; p < count; p++) {
      const r = c.ruin[p]!;
      if (r >= 0) {
        ruined++;
        ruinYears.push(input.years[r]!);
      }
      if (input.goal) {
        const v = c.netWorth[p * years + input.goal.yearIndex]!;
        if (v >= input.goal.target && (r < 0 || r > input.goal.yearIndex)) reached++;
      }
      const end = c.netWorth[p * years + years - 1]!;
      if (end < worstValue) {
        worstValue = end;
        worst = Array.from(c.netWorth.subarray(p * years, (p + 1) * years));
      }
    }
  }
  ruinYears.sort((a, b) => a - b);
  const last = years - 1;
  return {
    paths,
    years: input.years,
    bands,
    worst,
    success: paths > 0 ? (paths - ruined) / paths : 0,
    goal: input.goal && paths > 0 ? reached / paths : null,
    ruinYear: ruinYears.length > 0 ? ruinYears[Math.floor((ruinYears.length - 1) / 2)]! : null,
    endMedian: bands.p50[last] ?? 0,
    endP10: bands.p10[last] ?? 0,
    endMedianReal: (bands.p50[last] ?? 0) / (input.deflator[last] ?? 1),
  };
}

/** Splits paths into `parts` contiguous slices for a worker pool. */
export function slices(paths: number, parts: number): { from: number; to: number }[] {
  const size = Math.ceil(paths / Math.max(1, parts));
  const out: { from: number; to: number }[] = [];
  for (let from = 0; from < paths; from += size)
    out.push({ from, to: Math.min(paths, from + size) });
  return out;
}

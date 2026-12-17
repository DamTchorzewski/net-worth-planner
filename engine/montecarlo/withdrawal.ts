import { DEFAULT_CORRELATION, FAT_TAIL_DF, MARKET_CLASSES } from "./defaults";
import type { SimInput } from "./inputs";
import { cholesky, normalSource, pathRandom, studentT } from "./random";
import type { ReturnModel } from "./simulate";

export interface WithdrawalOptions {
  seed: number;
  model: ReturnModel;
  /** How many random markets to test each rate against. */
  paths: number;
  /** Yearly inflation as a fraction (0.025 = 2.5 %): withdrawals rise with it. */
  inflation: number;
  /** How long the money has to last, in years. */
  years?: number;
  /** The share of markets in which it has to last (0.9 = nine in ten). */
  confidence?: number;
  correlation?: readonly (readonly number[])[];
}

export interface WithdrawalResult {
  /** The highest first-year withdrawal as a share of the portfolio (0.0392 = 3.92 %). */
  rate: number;
  years: number;
  confidence: number;
}

/** Path indices of the withdrawal test start here, so its random streams never repeat the main run's. */
const STREAM_OFFSET = 1_000_000;

/**
 * The safe withdrawal rate of the plan's own investments: the highest share of the portfolio that can be
 * taken out in the first year, then the same amount raised with inflation every year, and still last
 * `years` years in at least `confidence` of the random markets. The portfolio mixes the accounts by their
 * start balances (real estate left out: it is not sold a slice at a time) with the same expected returns,
 * volatilities, correlations and return model as the main run; withdrawals come at each year's end.
 * Null when the plan holds no investments.
 */
export function safeWithdrawalRate(
  input: SimInput,
  options: WithdrawalOptions,
): WithdrawalResult | null {
  const years = options.years ?? 30;
  const confidence = options.confidence ?? 0.9;
  const property = MARKET_CLASSES.indexOf("property");
  const held = input.accounts.filter((a) => a.start > 0 && a.marketClass !== property);
  const total = held.reduce((s, a) => s + a.start, 0);
  if (total <= 0 || options.paths <= 0) return null;

  const classes = MARKET_CLASSES.length;
  const l = cholesky(options.correlation ?? DEFAULT_CORRELATION);
  const z = new Float64Array(classes);
  const shock = new Float64Array(classes);
  // Real growth factors of the portfolio, path-major: growth[p × years + y].
  const growth = new Float64Array(options.paths * years);
  for (let p = 0; p < options.paths; p++) {
    const normal = normalSource(pathRandom(options.seed, STREAM_OFFSET + p));
    const draw = options.model === "fat-tailed" ? () => studentT(normal, FAT_TAIL_DF) : normal;
    for (let y = 0; y < years; y++) {
      for (let c = 0; c < classes; c++) z[c] = draw();
      for (let c = classes - 1; c >= 0; c--) {
        let sum = 0;
        const row = l[c]!;
        for (let k = 0; k <= c; k++) sum += row[k]! * z[k]!;
        shock[c] = sum;
      }
      let r = 0;
      for (const a of held) {
        const own = a.mean + a.volatility * shock[a.marketClass]!;
        let g = Math.max(own, -1);
        if (g > 0 && a.taxedYearly) g -= g * input.capitalGainsRate;
        r += (a.start / total) * g;
      }
      growth[p * years + y] = (1 + r) / (1 + options.inflation);
    }
  }

  const lasts = (rate: number): number => {
    let ok = 0;
    for (let p = 0; p < options.paths; p++) {
      let balance = 1;
      let y = 0;
      for (; y < years; y++) {
        balance = balance * growth[p * years + y]! - rate;
        if (balance < 0) break;
      }
      if (y === years) ok++;
    }
    return ok / options.paths;
  };

  // A rate that lasts in more markets is never higher, so halving the interval finds the edge.
  let low = 0;
  let high = 0.5;
  if (lasts(high) >= confidence) return { rate: high, years, confidence };
  while (high - low > 0.00005) {
    const mid = (low + high) / 2;
    if (lasts(mid) >= confidence) low = mid;
    else high = mid;
  }
  // Rounded down to a hundredth of a percent: the shown rate never promises more than was tested.
  return { rate: Math.floor(low * 10_000) / 10_000, years, confidence };
}

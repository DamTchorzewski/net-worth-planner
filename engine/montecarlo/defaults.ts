import type { AssetKind } from "../model/household";

/** Groups that move together: one random shock per group and year, correlated across groups. */
export const MARKET_CLASSES = ["cash", "bonds", "equity", "property", "crypto", "other"] as const;
export type MarketClass = (typeof MARKET_CLASSES)[number];

export const CLASS_OF: Record<AssetKind, MarketClass> = {
  cash: "cash",
  savings: "cash",
  "treasury-bond": "bonds",
  bond: "bonds",
  etf: "equity",
  stock: "equity",
  pension: "equity",
  "real-estate": "property",
  crypto: "crypto",
  other: "other",
};

/**
 * Yearly volatility (standard deviation of the return, percent) by kind: round figures in the range
 * of long-run history for each kind, editable in the stress test. The mean is the account's own
 * expected return.
 */
export const DEFAULT_VOLATILITY: Record<AssetKind, number> = {
  cash: 0.5,
  savings: 0.8,
  "treasury-bond": 2,
  bond: 6,
  etf: 16,
  stock: 22,
  pension: 10,
  "real-estate": 8,
  crypto: 70,
  other: 10,
};

/** Correlation of the yearly shocks between classes, in MARKET_CLASSES order. */
export const DEFAULT_CORRELATION: readonly (readonly number[])[] = [
  [1, 0.2, 0, 0, 0, 0],
  [0.2, 1, 0.1, 0.1, 0, 0.1],
  [0, 0.1, 1, 0.4, 0.3, 0.5],
  [0, 0.1, 0.4, 1, 0.1, 0.3],
  [0, 0, 0.3, 0.1, 1, 0.2],
  [0, 0.1, 0.5, 0.3, 0.2, 1],
];

/** Degrees of freedom of the fat-tailed model: heavier tails than normal, still a finite variance. */
export const FAT_TAIL_DF = 5;

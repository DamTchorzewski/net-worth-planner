import type { CurrencyCode } from "./currency";
import type { Decimal } from "./decimal";
import { dec, type DecimalInput, ONE } from "./decimal";
import { Money } from "./money";

/** One exchange rate: 1 `base` costs `rate` `quote` on `date` (ISO 8601, YYYY-MM-DD). */
export interface FxRate {
  date: string;
  base: CurrencyCode;
  quote: CurrencyCode;
  rate: string;
  /** Where it came from: typed by the user, or the NBP table A of that date. */
  source: "manual" | "nbp";
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Dated exchange rates. A conversion on a date uses the latest rate on or before that date, the way
 * the NBP mid rate of the last business day applies; a reverse pair is inverted; a pair with no direct
 * rate goes through a common currency (PLN for NBP rates). Rates are kept exact; the converted amount
 * is not rounded (round it where the ledger rounds).
 */
export class FxTable {
  private readonly byPair = new Map<string, { date: string; rate: Decimal }[]>();

  constructor(rates: readonly FxRate[] = []) {
    for (const r of rates) this.add(r);
  }

  add(rate: FxRate): void {
    if (!ISO_DATE.test(rate.date)) throw new RangeError(`Not an ISO date: ${rate.date}`);
    const value = dec(rate.rate);
    if (!value.isPositive() || value.isZero()) throw new RangeError("A rate must be positive");
    if (rate.base === rate.quote) return;
    const list = this.byPair.get(key(rate.base, rate.quote)) ?? [];
    const at = list.findIndex((x) => x.date === rate.date);
    if (at >= 0) list.splice(at, 1);
    list.push({ date: rate.date, rate: value });
    list.sort((a, b) => a.date.localeCompare(b.date));
    this.byPair.set(key(rate.base, rate.quote), list);
  }

  /** The rate base→quote valid on `date`, or undefined when none is known. */
  rate(base: CurrencyCode, quote: CurrencyCode, date: string): Decimal | undefined {
    if (base === quote) return ONE;
    const direct = latest(this.byPair.get(key(base, quote)), date);
    if (direct) return direct;
    const inverse = latest(this.byPair.get(key(quote, base)), date);
    if (inverse) return ONE.div(inverse);
    for (const via of this.currencies()) {
      if (via === base || via === quote) continue;
      const a = this.directOrInverse(base, via, date);
      const b = a && this.directOrInverse(via, quote, date);
      if (a && b) return a.mul(b);
    }
    return undefined;
  }

  convert(money: Money, to: CurrencyCode, date: string): Money {
    const rate = this.rate(money.currency, to, date);
    if (!rate) throw new RangeError(`No ${money.currency}/${to} rate on or before ${date}`);
    return Money.of(money.amount.mul(rate), to);
  }

  /** Every rate, for storage and export. */
  toJSON(): FxRate[] {
    const out: FxRate[] = [];
    for (const [pair, list] of this.byPair) {
      const [base, quote] = pair.split("/") as [CurrencyCode, CurrencyCode];
      for (const x of list)
        out.push({ date: x.date, base, quote, rate: x.rate.toString(), source: "manual" });
    }
    return out;
  }

  private directOrInverse(a: CurrencyCode, b: CurrencyCode, date: string): Decimal | undefined {
    const direct = latest(this.byPair.get(key(a, b)), date);
    if (direct) return direct;
    const inverse = latest(this.byPair.get(key(b, a)), date);
    return inverse ? ONE.div(inverse) : undefined;
  }

  private currencies(): Set<CurrencyCode> {
    const set = new Set<CurrencyCode>();
    for (const pair of this.byPair.keys()) {
      for (const c of pair.split("/")) set.add(c as CurrencyCode);
    }
    return set;
  }
}

function key(base: CurrencyCode, quote: CurrencyCode): string {
  return `${base}/${quote}`;
}

function latest(list: { date: string; rate: Decimal }[] | undefined, date: string) {
  if (!list) return undefined;
  for (let i = list.length - 1; i >= 0; i--) {
    const item = list[i]!;
    if (item.date <= date) return item.rate;
  }
  return undefined;
}

/** A rate from a number typed by the user, validated the same way as stored ones. */
export function manualRate(
  date: string,
  base: CurrencyCode,
  quote: CurrencyCode,
  rate: DecimalInput,
): FxRate {
  return { date, base, quote, rate: dec(rate).toString(), source: "manual" };
}

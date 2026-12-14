import type DecimalJs from "decimal.js";
import { type CurrencyCode, isCurrency, minorUnits } from "./currency";
import { Decimal, dec, type DecimalInput, ZERO } from "./decimal";

/** How Money travels through JSON, IndexedDB and the workers: a decimal string, never a float. */
export interface MoneyJson {
  amount: string;
  currency: CurrencyCode;
}

/**
 * An amount in one currency, immutable, exact (decimal.js). Arithmetic keeps full precision; `round()`
 * rounds half-up to the currency's minor unit (grosze for PLN) at the points where a bank or the tax
 * office rounds. Adding two currencies is an error: convert first (`FxTable`).
 */
export class Money {
  private constructor(
    readonly amount: Decimal,
    readonly currency: CurrencyCode,
  ) {}

  static of(amount: DecimalInput, currency: CurrencyCode): Money {
    if (!isCurrency(currency)) throw new RangeError(`Unknown currency: ${String(currency)}`);
    return new Money(dec(amount), currency);
  }

  static zero(currency: CurrencyCode): Money {
    return new Money(ZERO, currency);
  }

  static fromJSON(json: MoneyJson): Money {
    return Money.of(json.amount, json.currency);
  }

  /** The sum of a list in one currency; an empty list is zero. */
  static sum(items: readonly Money[], currency: CurrencyCode): Money {
    return items.reduce((acc, m) => acc.add(m), Money.zero(currency));
  }

  add(other: Money): Money {
    this.assertSame(other);
    return new Money(this.amount.add(other.amount), this.currency);
  }

  sub(other: Money): Money {
    this.assertSame(other);
    return new Money(this.amount.sub(other.amount), this.currency);
  }

  mul(factor: DecimalInput): Money {
    return new Money(this.amount.mul(dec(factor)), this.currency);
  }

  div(divisor: DecimalInput): Money {
    const d = dec(divisor);
    if (d.isZero()) throw new RangeError("Division of money by zero");
    return new Money(this.amount.div(d), this.currency);
  }

  neg(): Money {
    return new Money(this.amount.neg(), this.currency);
  }

  abs(): Money {
    return new Money(this.amount.abs(), this.currency);
  }

  /** Rounds half-up to the minor unit (0.005 PLN → 0.01 PLN, -0.005 → -0.01). */
  round(rounding: DecimalJs.Rounding = Decimal.ROUND_HALF_UP): Money {
    return new Money(
      this.amount.toDecimalPlaces(minorUnits(this.currency), rounding),
      this.currency,
    );
  }

  /** Splits into `parts` amounts in the minor unit that add up exactly; the first ones get the extra grosze. */
  allocate(parts: number): Money[] {
    if (!Number.isInteger(parts) || parts < 1)
      throw new RangeError("parts must be a positive integer");
    const unit = new Decimal(10).pow(-minorUnits(this.currency));
    const total = this.round().amount;
    const base = total.div(parts).toDecimalPlaces(minorUnits(this.currency), Decimal.ROUND_DOWN);
    let rest = total.sub(base.mul(parts));
    return Array.from({ length: parts }, () => {
      const step = rest.gte(unit) ? unit : rest.lte(unit.neg()) ? unit.neg() : new Decimal(0);
      rest = rest.sub(step);
      return new Money(base.add(step), this.currency);
    });
  }

  isZero(): boolean {
    return this.amount.isZero();
  }

  isNegative(): boolean {
    return this.amount.isNegative() && !this.amount.isZero();
  }

  isPositive(): boolean {
    return this.amount.isPositive() && !this.amount.isZero();
  }

  compare(other: Money): -1 | 0 | 1 {
    this.assertSame(other);
    return this.amount.comparedTo(other.amount) as -1 | 0 | 1;
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.amount.eq(other.amount);
  }

  min(other: Money): Money {
    return this.compare(other) <= 0 ? this : other;
  }

  max(other: Money): Money {
    return this.compare(other) >= 0 ? this : other;
  }

  /** The amount as a plain decimal string with the minor-unit places ("1234.50"). */
  toFixed(): string {
    return this.amount.toFixed(minorUnits(this.currency), Decimal.ROUND_HALF_UP);
  }

  /** A float for charts and Monte Carlo inputs only (ADR 0002); never for ledger arithmetic. */
  toNumber(): number {
    return this.amount.toNumber();
  }

  toJSON(): MoneyJson {
    return { amount: this.amount.toString(), currency: this.currency };
  }

  toString(): string {
    return `${this.toFixed()} ${this.currency}`;
  }

  private assertSame(other: Money): void {
    if (other.currency !== this.currency) {
      throw new TypeError(
        `Currency mismatch: ${this.currency} and ${other.currency}; convert first`,
      );
    }
  }
}

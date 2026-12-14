import DecimalJs from "decimal.js";

/**
 * The engine's own Decimal: 40 significant digits and half-up rounding, the way Polish banks and the
 * tax code round to the grosz. A separate clone, so no other code can change these settings.
 */
export const Decimal = DecimalJs.clone({
  precision: 40,
  rounding: DecimalJs.ROUND_HALF_UP,
  toExpNeg: -20,
  toExpPos: 30,
});
export type Decimal = InstanceType<typeof Decimal>;

/** Anything the engine accepts as an amount: a decimal string ("1234.56"), a number or a Decimal. */
export type DecimalInput = string | number | Decimal;

export function dec(value: DecimalInput): Decimal {
  if (typeof value === "string" && !/^[-+]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?$/i.test(value.trim())) {
    throw new RangeError(`Not a decimal number: "${value}"`);
  }
  const d = new Decimal(value);
  if (!d.isFinite()) throw new RangeError(`Not a finite number: ${String(value)}`);
  return d;
}

export const ZERO = new Decimal(0);
export const ONE = new Decimal(1);
export const HUNDRED = new Decimal(100);

/** A percentage written as people write it (7.5 means 7.5 %) as a fraction (0.075). */
export function pct(value: DecimalInput): Decimal {
  return dec(value).div(HUNDRED);
}

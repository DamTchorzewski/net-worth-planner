/**
 * The currencies WealthLab knows, with their minor units (ISO 4217). Others can be added; the list is
 * what Polish households hold most and what the NBP publishes in table A.
 */
export const CURRENCIES = {
  PLN: { minor: 2 },
  EUR: { minor: 2 },
  USD: { minor: 2 },
  GBP: { minor: 2 },
  CHF: { minor: 2 },
  CZK: { minor: 2 },
  SEK: { minor: 2 },
  NOK: { minor: 2 },
  DKK: { minor: 2 },
  JPY: { minor: 0 },
  BTC: { minor: 8 },
} as const satisfies Record<string, { minor: number }>;

export type CurrencyCode = keyof typeof CURRENCIES;

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export function isCurrency(code: string): code is CurrencyCode {
  return Object.hasOwn(CURRENCIES, code);
}

export function minorUnits(code: CurrencyCode): number {
  return CURRENCIES[code].minor;
}

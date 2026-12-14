import { Injectable } from "@angular/core";
import type { CurrencyCode } from "@engine/index";

/** One mid rate from the NBP table A, as WealthLab stores it. */
export interface NbpRate {
  date: string;
  base: CurrencyCode;
  quote: "PLN";
  rate: string;
  source: "nbp";
}

/** The currencies of the NBP table A that WealthLab knows (PLN is the quote; BTC is not published). */
export const NBP_CURRENCIES: readonly CurrencyCode[] = [
  "EUR",
  "USD",
  "GBP",
  "CHF",
  "CZK",
  "SEK",
  "NOK",
  "DKK",
  "JPY",
];

export const NBP_API = "https://api.nbp.pl/api/exchangerates/rates/a";

/** Reads one answer of `GET {NBP_API}/{code}/?format=json`; null when it is not the expected shape. */
export function parseNbpAnswer(code: CurrencyCode, body: unknown): NbpRate | null {
  if (typeof body !== "object" || body === null) return null;
  const rates = (body as { rates?: unknown }).rates;
  if (!Array.isArray(rates) || rates.length === 0) return null;
  const last = rates.at(-1) as { effectiveDate?: unknown; mid?: unknown };
  if (typeof last.effectiveDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(last.effectiveDate))
    return null;
  if (typeof last.mid !== "number" || !(last.mid > 0)) return null;
  return {
    date: last.effectiveDate,
    base: code,
    quote: "PLN",
    rate: String(last.mid),
    source: "nbp",
  };
}

/**
 * The latest NBP mid rates against PLN. Only called after the person turned it on in Settings; the
 * request carries nothing but the currency code (docs/privacy.md).
 */
@Injectable({ providedIn: "root" })
export class NbpRates {
  async latest(codes: readonly CurrencyCode[]): Promise<NbpRate[]> {
    const wanted = codes.filter((c) => NBP_CURRENCIES.includes(c));
    const answers = await Promise.all(
      wanted.map(async (code) => {
        const res = await fetch(`${NBP_API}/${code.toLowerCase()}/?format=json`, {
          headers: { Accept: "application/json" },
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (!res.ok) throw new Error(`NBP ${res.status}`);
        const rate = parseNbpAnswer(code, await res.json());
        if (!rate) throw new Error("NBP answered in an unexpected shape");
        return rate;
      }),
    );
    return answers;
  }
}

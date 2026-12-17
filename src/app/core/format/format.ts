import { computed, inject, Injectable } from "@angular/core";
import type { Decimal, Money } from "@engine/index";
import { I18n } from "../i18n/i18n";

export type Amount = Money | Decimal | number | string;

/**
 * Money, numbers, percentages and dates through Intl, in the current language. Formatters are cached
 * per locale and option set, not created per render.
 */
@Injectable({ providedIn: "root" })
export class Format {
  private readonly i18n = inject(I18n);
  private readonly cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
  private readonly locale = computed(() => this.i18n.intlLocale());

  /** 1 234,56 zł (pl) or PLN 1,234.56 (en). `whole` drops the grosze for large figures. */
  money(
    value: Amount,
    currency?: string,
    opts: { whole?: boolean; signed?: boolean } = {},
  ): string {
    const cur = currency ?? (isMoney(value) ? value.currency : "PLN");
    if (cur === "BTC") return `${this.decimal(value, 8)} BTC`;
    const digits = opts.whole || cur === "JPY" ? 0 : 2;
    return this.number({
      style: "currency",
      currency: cur,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      signDisplay: opts.signed ? "exceptZero" : "auto",
    }).format(toNumber(value));
  }

  /** 1,2 mln zł: for chart axes and tight places. */
  compactMoney(value: Amount, currency = "PLN"): string {
    return this.number({
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(toNumber(value));
  }

  decimal(value: Amount, maximumFractionDigits = 2): string {
    return this.number({ maximumFractionDigits }).format(toNumber(value));
  }

  /** A percentage given as people write it: 7.5 → 7,5 %. */
  percent(value: Amount, maximumFractionDigits = 1, minimumFractionDigits = 0): string {
    return this.number({ style: "percent", maximumFractionDigits, minimumFractionDigits }).format(
      toNumber(value) / 100,
    );
  }

  /** 14 grudnia 2026 / 14 December 2026 from YYYY-MM-DD. */
  date(iso: string, style: "long" | "short" | "month" = "long"): string {
    const opts: Intl.DateTimeFormatOptions =
      style === "long"
        ? { dateStyle: "long", timeZone: "UTC" }
        : style === "short"
          ? { dateStyle: "short", timeZone: "UTC" }
          : { month: "short", year: "numeric", timeZone: "UTC" };
    return this.dateFormat(opts).format(new Date(`${iso}T00:00:00Z`));
  }

  private number(opts: Intl.NumberFormatOptions): Intl.NumberFormat {
    const key = `n|${this.locale()}|${JSON.stringify(opts)}`;
    let f = this.cache.get(key) as Intl.NumberFormat | undefined;
    if (!f) {
      f = new Intl.NumberFormat(this.locale(), opts);
      this.cache.set(key, f);
    }
    return f;
  }

  private dateFormat(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const key = `d|${this.locale()}|${JSON.stringify(opts)}`;
    let f = this.cache.get(key) as Intl.DateTimeFormat | undefined;
    if (!f) {
      f = new Intl.DateTimeFormat(this.locale(), opts);
      this.cache.set(key, f);
    }
    return f;
  }
}

function isMoney(v: Amount): v is Money {
  return typeof v === "object" && v !== null && "currency" in v && "amount" in v;
}

function toNumber(v: Amount): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v);
  return v.toNumber();
}

import { DOCUMENT } from "@angular/common";
import { computed, effect, inject, Injectable, signal } from "@angular/core";
import { en, type Messages } from "./messages.en";
import { pl } from "./messages.pl";

export type Locale = "pl" | "en";

export const LOCALES: readonly Locale[] = ["pl", "en"];
const MESSAGES: Record<Locale, Messages> = { pl, en };
/** BCP 47 tags used for Intl and <html lang>. */
export const INTL_LOCALE: Record<Locale, string> = { pl: "pl-PL", en: "en-GB" };

/** Polish lives at `/`, English under `/en/` (standards: accessibility.md, Locale). */
export function localeFromUrl(url: string): Locale {
  return /^\/en(\/|$|\?|#)/.test(url) ? "en" : "pl";
}

/** The same page in another locale: `/loans` <-> `/en/loans`. */
export function urlInLocale(url: string, target: Locale): string {
  const bare = url.replace(/^\/en(?=\/|$|\?|#)/, "") || "/";
  if (target === "pl") return bare;
  return bare === "/" ? "/en" : `/en${bare}`;
}

/**
 * The current locale and its messages. The locale follows the URL, so every page has its own address
 * per language and a reload keeps the language.
 */
@Injectable({ providedIn: "root" })
export class I18n {
  private readonly document = inject(DOCUMENT);

  readonly locale = signal<Locale>(localeFromUrl(this.document.location?.pathname ?? "/"));
  readonly t = computed(() => MESSAGES[this.locale()]);
  readonly intlLocale = computed(() => INTL_LOCALE[this.locale()]);
  readonly otherLocale = computed<Locale>(() => (this.locale() === "pl" ? "en" : "pl"));
  /** The current URL, kept for the language switch. */
  readonly url = signal(this.document.location?.pathname ?? "/");

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.locale();
    });
  }

  /**
   * Called on every finished navigation (by the shell). The router is not injected here because the
   * title strategy, which the router itself needs, depends on this service.
   */
  navigated(url: string): void {
    this.url.set(url);
    this.locale.set(localeFromUrl(url));
  }

  /** An app path in the current locale: `link('/loans')` is `/en/loans` in English. */
  link(path: string): string {
    return urlInLocale(path, this.locale());
  }

  /** Picks the plural form with Intl.PluralRules (Polish: one, few, many). */
  plural(count: number, forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }) {
    const rule = new Intl.PluralRules(this.intlLocale()).select(count);
    return forms[rule] ?? forms.other;
  }
}

import { DOCUMENT } from "@angular/common";
import {
  computed,
  type EnvironmentProviders,
  effect,
  inject,
  Injectable,
  provideAppInitializer,
  signal,
} from "@angular/core";
import type { Messages } from "./messages.en";

export type Locale = "pl" | "en";

export const LOCALES: readonly Locale[] = ["pl", "en"];
/** Each language is its own chunk: a visitor downloads only the messages of the language in use. */
const LOADERS: Record<Locale, () => Promise<Messages>> = {
  pl: () => import("./messages.pl").then((m) => m.pl),
  en: () => import("./messages.en").then((m) => m.en),
};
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
  private readonly messages = signal<Partial<Record<Locale, Messages>>>({});
  /** The messages of the current locale; `provideI18n()` loads them before the app starts. */
  readonly t = computed(() => {
    const loaded = this.messages();
    return (loaded[this.locale()] ?? loaded[this.otherLocale()]) as Messages;
  });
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
    const locale = localeFromUrl(url);
    void this.load(locale).then(() => {
      if (localeFromUrl(this.url()) === locale) this.locale.set(locale);
    });
  }

  /** Loads the messages of a locale once; later calls resolve at once. */
  async load(locale: Locale): Promise<void> {
    if (this.messages()[locale]) return;
    const messages = await LOADERS[locale]();
    this.messages.update((loaded) => ({ ...loaded, [locale]: messages }));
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

/** Loads the messages of the language in the URL before the first render. */
export function provideI18n(): EnvironmentProviders {
  return provideAppInitializer(() => {
    const i18n = inject(I18n);
    return i18n.load(i18n.locale());
  });
}

import { en } from "./messages.en";
import { pl } from "./messages.pl";
import { localeFromUrl, urlInLocale } from "./i18n";

/** Collects every leaf path of a message tree, so the two locales can be compared key by key. */
function keys(tree: object, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === "object" && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("i18n", () => {
  it("has the same keys in Polish and English", () => {
    expect(keys(pl).sort()).toEqual(keys(en).sort());
  });

  it("has no empty message", () => {
    for (const tree of [pl, en]) {
      for (const path of keys(tree)) {
        const value = path
          .split(".")
          .reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], tree);
        if (typeof value === "string") expect(value.trim(), path).not.toBe("");
      }
    }
  });

  it("reads the locale from the URL", () => {
    expect(localeFromUrl("/")).toBe("pl");
    expect(localeFromUrl("/loans")).toBe("pl");
    expect(localeFromUrl("/en")).toBe("en");
    expect(localeFromUrl("/en/loans?x=1")).toBe("en");
    expect(localeFromUrl("/entries")).toBe("pl");
  });

  it("maps a page to the other locale", () => {
    expect(urlInLocale("/", "en")).toBe("/en");
    expect(urlInLocale("/loans", "en")).toBe("/en/loans");
    expect(urlInLocale("/en/loans", "pl")).toBe("/loans");
    expect(urlInLocale("/en", "pl")).toBe("/");
    expect(urlInLocale("/en/loans", "en")).toBe("/en/loans");
  });
});

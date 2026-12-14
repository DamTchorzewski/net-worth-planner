/**
 * English messages: the reference shape. `messages.pl.ts` must have the same keys (the type checks it),
 * so a missing translation fails `pnpm typecheck` instead of falling back silently.
 * Plurals use functions with Intl.PluralRules (see `plural()` in i18n.ts).
 */
export const en = {
  meta: {
    appName: "WealthLab",
    tagline: "Plan your money locally. Compare futures. Stress-test the plan.",
  },
  shell: {
    skipLink: "Skip to content",
    mainNav: "Main",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    language: "Language",
    switchToOther: "Polski",
    otherLocaleName: "Polish",
    theme: "Theme",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    localOnly: "Your data never leaves this browser.",
    disclaimer:
      "WealthLab is a planning tool, not financial, tax or investment advice. Results depend on your assumptions.",
    source: "Source code",
  },
  nav: {
    dashboard: "Overview",
    netWorth: "Net worth",
    cashflow: "Cash flow",
    loans: "Loans",
    scenarios: "Scenarios",
    simulation: "Stress test",
    taxes: "Taxes",
    data: "Import & export",
    settings: "Settings",
  },
  pages: {
    dashboard: {
      title: "Overview",
      lead: "Where you stand today and where the plan takes you.",
    },
    netWorth: {
      title: "Net worth",
      lead: "Everything you own minus everything you owe, in one currency.",
    },
    cashflow: {
      title: "Cash flow",
      lead: "Income, costs and savings, year by year, with inflation.",
    },
    loans: {
      title: "Loans",
      lead: "Repayment schedules and what an overpayment really saves.",
    },
    scenarios: {
      title: "Scenarios",
      lead: "Fork the plan into up to four futures and compare them on one timeline.",
    },
    simulation: {
      title: "Stress test",
      lead: "Thousands of possible markets: how often the plan holds.",
    },
    taxes: {
      title: "Taxes",
      lead: "Tax profiles per year, each rule with its legal source.",
    },
    data: {
      title: "Import & export",
      lead: "Bring in bank statements, back up encrypted, share a scenario.",
    },
    settings: {
      title: "Settings",
      lead: "Currency, language, theme and the data stored in this browser.",
    },
    notFound: {
      title: "Page not found",
      lead: "This address does not lead anywhere in WealthLab.",
      back: "Go to the overview",
    },
  },
  common: {
    comingSoon: "This part is being built.",
  },
};

/** The shape every locale must match: same keys, strings stay strings, functions keep their signature. */
export type Messages = Widen<typeof en>;

type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => R
    : { [K in keyof T]: Widen<T[K]> };

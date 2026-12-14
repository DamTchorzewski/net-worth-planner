import type { Messages } from "./messages.en";

/** Polish messages. The type makes a missing or extra key a compile error. */
export const pl: Messages = {
  meta: {
    appName: "WealthLab",
    tagline: "Planuj finanse lokalnie. Porównuj przyszłości. Testuj plan na kryzys.",
  },
  shell: {
    skipLink: "Przejdź do treści",
    mainNav: "Główna",
    openMenu: "Otwórz menu",
    closeMenu: "Zamknij menu",
    language: "Język",
    switchToOther: "English",
    otherLocaleName: "angielski",
    theme: "Motyw",
    themeSystem: "Systemowy",
    themeLight: "Jasny",
    themeDark: "Ciemny",
    localOnly: "Twoje dane nie opuszczają tej przeglądarki.",
    disclaimer:
      "WealthLab to narzędzie do planowania, a nie doradztwo finansowe, podatkowe ani inwestycyjne. Wyniki zależą od Twoich założeń.",
    source: "Kod źródłowy",
  },
  nav: {
    dashboard: "Przegląd",
    netWorth: "Majątek",
    cashflow: "Przepływy",
    loans: "Kredyty",
    scenarios: "Scenariusze",
    simulation: "Test odporności",
    taxes: "Podatki",
    data: "Import i eksport",
    settings: "Ustawienia",
  },
  pages: {
    dashboard: {
      title: "Przegląd",
      lead: "Gdzie jesteś dziś i dokąd prowadzi Cię plan.",
    },
    netWorth: {
      title: "Majątek",
      lead: "Wszystko, co masz, minus wszystko, co jesteś winien, w jednej walucie.",
    },
    cashflow: {
      title: "Przepływy",
      lead: "Dochody, koszty i oszczędności rok po roku, z inflacją.",
    },
    loans: {
      title: "Kredyty",
      lead: "Harmonogramy spłat i ile naprawdę daje nadpłata.",
    },
    scenarios: {
      title: "Scenariusze",
      lead: "Rozgałęź plan na maksymalnie cztery przyszłości i porównaj je na jednej osi czasu.",
    },
    simulation: {
      title: "Test odporności",
      lead: "Tysiące możliwych rynków: jak często plan się utrzymuje.",
    },
    taxes: {
      title: "Podatki",
      lead: "Profile podatkowe na każdy rok, każda reguła ze źródłem prawnym.",
    },
    data: {
      title: "Import i eksport",
      lead: "Wczytaj wyciągi, zrób zaszyfrowaną kopię, udostępnij scenariusz.",
    },
    settings: {
      title: "Ustawienia",
      lead: "Waluta, język, motyw i dane zapisane w tej przeglądarce.",
    },
    notFound: {
      title: "Nie ma takiej strony",
      lead: "Ten adres nie prowadzi do żadnego miejsca w WealthLab.",
      back: "Przejdź do przeglądu",
    },
  },
  common: {
    comingSoon: "Ta część jest w budowie.",
  },
};

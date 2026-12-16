# Typed message files and a locale prefix in the URL

Status: accepted
Date: 2026-12-14

## Context

WealthLab ships in Polish and English. The standard (accessibility.md, Locale) wants Polish at `/`, other
languages under a prefix, every page with its own URL per language, texts in one place per language and
a missing translation caught by the typecheck or a test.

## Decision

- Messages are TypeScript objects: `messages.en.ts` defines the shape, `messages.pl.ts` is typed against
  it, so a missing or extra key fails `pnpm typecheck`; templates read `t().section.key`, checked by
  strict templates. Plurals are functions using `Intl.PluralRules`.
- The router has the same pages twice: under `en/` and at the root. The locale follows the URL; the
  language switch links to the same page in the other locale. `<html lang>` and the title follow it.
- Numbers, money and dates go through `Intl` formatters created once per locale.

## Consequences

- One build serves both languages and the switch needs no reload.
- No translation-tool workflow (XLIFF); contributors edit two TypeScript files.

## Alternatives considered

- **Angular built-in i18n (`$localize`)**: one build per locale, a reload to switch, harder offline PWA
  with two service-worker scopes.
- **Transloco or ngx-translate**: runtime keys as strings, a missing key is found only at run time.

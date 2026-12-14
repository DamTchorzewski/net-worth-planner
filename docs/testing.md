# Testing

How WealthLab is tested and how to run it. When the tests run on GitHub is in
[deployment.md](deployment.md); the standard is `reops/standards/testing.md`.

| Command            | Runs                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `pnpm test`        | engine tests (`vitest`, `engine/**/*.test.ts`) and app tests (`ng test`, `src/**/*.spec.ts`) |
| `pnpm test:engine` | the engine tests in watch mode                                                               |
| `pnpm test:e2e`    | Playwright against the production build, desktop (1440 × 900) and mobile (Pixel 7)           |
| `pnpm check`       | format, lint, typecheck, `pnpm test`                                                         |

## Engine

- Next to the code (`engine/loans/amortisation.ts` → `amortisation.test.ts`), no network, no clock, no
  randomness except the seeded PRNG.
- Money is checked against **worked examples** from outside the code (bank schedules, the tax office's
  examples), cited in the test.
- **Property tests** (fast-check) for invariants: a schedule's principal adds up to the loan, a fork of a
  scenario changes nothing until edited, a seeded simulation repeats exactly.

## App

- Components and services with `ng test` (Vitest, jsdom).
- i18n: both locales have the same keys and no empty message (`core/i18n/i18n.spec.ts`).

## End to end (`tests/e2e/`)

| File                     | Proves                                                                                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `helpers.ts`             | `ROUTES` (every page in both languages), `trackErrors`, `trackForeignRequests`                                                                     |
| `smoke.spec.ts`          | every route answers 200 with one `<h1>`, the right `lang`, no console error (CSP included), no horizontal scroll, **no request to another origin** |
| `a11y.spec.ts`           | axe, WCAG 2.2 AA, light and dark                                                                                                                   |
| `reduced-motion.spec.ts` | nothing animates with `prefers-reduced-motion: reduce`                                                                                             |
| `shell.spec.ts`          | language switch keeps the page, theme survives a reload, skip link, mobile menu dialog                                                             |

The preview server applies the same headers as Firebase (`serve.json` from `postbuild`), so a CSP
violation shows as a console error and fails the smoke test.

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
| `offline.spec.ts`        | after the first visit the service worker serves the app with the network cut                                                                       |

The preview server applies the same headers as Firebase (`serve.json` from `postbuild`), so a CSP
violation shows as a console error and fails the smoke test.

## Lighthouse

Before a release that changes layout, fonts or scripts: `pnpm build && pnpm preview`, then Lighthouse 13 (mobile,
default throttling) on every page; run each page at least twice, since the simulated phone multiplies the
machine's own timings and one run can be off by ten points. Last run, 2026-12-16, two runs per page on a local
preview (Accessibility, Best Practices and SEO 100 on every page; FCP and LCP 0.8–0.9 s; CLS 0–0.02):

| Page (Polish, English)                  | Mobile Performance | TBT        |
| --------------------------------------- | ------------------ | ---------- |
| Loans, Taxes, Import & export, Settings | 94–99              | 110–260 ms |
| Cash flow                               | 94–98              | 160–310 ms |
| Net worth                               | 91–93              | 230–470 ms |
| Overview, Scenarios, Stress test        | 88–93              | 270–450 ms |

First paint and LCP no longer wait for the app: every page is prerendered and the app starts after the first
paint (`public/boot.js`); the sample banner is prerendered and hidden before the first paint for people with
their own plan. The rest is main-thread work after the start: the overview, Scenarios and the stress test
project four paths with decimal arithmetic (about 150 ms on a desktop, four times that on Lighthouse's phone).
What would close the gap is in [status.md](status.md#known-gaps).

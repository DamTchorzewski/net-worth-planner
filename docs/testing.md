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

Before a release that changes layout, fonts or scripts: `pnpm build && pnpm preview`, then Lighthouse (default
throttling) on the overview and the stress test. Last run, 2026-12-15, on a local preview:

| Page                    | Device  | Performance | Accessibility, Best Practices, SEO | FCP / LCP             | TBT        | CLS |
| ----------------------- | ------- | ----------- | ---------------------------------- | --------------------- | ---------- | --- |
| `/`, `/en`              | desktop | 99          | 100                                | 0.7 s / 0.8 s         | 0 ms       | 0   |
| `/en/simulation`        | desktop | 100         | 100                                | 0.6 s / 0.6 s         | 0 ms       | 0   |
| `/en`, `/en/simulation` | mobile  | 69–87       | 100                                | 2.5–3.1 s / 2.9–3.9 s | 230–480 ms | 0   |

Measured first paint on the same runs is about 0.35 s: the mobile numbers are Lighthouse's simulation of a slow
phone and network over about 330 kB of scripts and fonts the page asks for early (Angular, the engine with its
schema and storage, Inter). The spread comes from the machine's load. Mobile stays below the 95 of
`performance.md`; what would close the gap is in [status.md](status.md#known-gaps).

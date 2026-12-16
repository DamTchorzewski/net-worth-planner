# Architecture

How WealthLab is built and why. The decisions behind it are in [adr/](adr/) (index in
[decisions.md](decisions.md)); the roadmap is [plan.md](plan.md), the state of the build
[status.md](status.md).

## Shape

A static Angular single-page app with no back end. Everything the user enters stays in the browser
(IndexedDB); calculations run in a framework-free engine, the heavy ones in Web Workers.

```
src/app/
  core/          shell and navigation, theme, i18n (typed messages, locale from the URL), formatters,
                 storage (Dexie), PWA
  features/      one folder per page: dashboard, net-worth, cashflow, loans, taxes, scenarios,
                 simulation, import-export (data), settings
  shared/        UI kit on native elements + Tailwind tokens, chart wrappers (ngx-echarts)
engine/          framework-free TypeScript, no Angular, no DOM (eslint enforces it)
  money/         Money on decimal.js, currencies, dated FX rates
  model/         household, accounts, flows, events; scenario fork and merge
  projection/    deterministic year-by-year projection in decimals
  loans/         amortisation, rate changes, overpayments
  tax/           the plugin interface and the Polish plugins per year
  montecarlo/    seeded PRNG, return models, Cholesky correlation, statistics on Float64Array
  workers/       Comlink entry points for the simulation pool
tests/e2e/       Playwright: smoke, a11y, privacy (no foreign requests), main flows
scripts/         postbuild (size budget, CSP hash check, serve.json), deploy to Firebase, health check,
                 release package, icons, README screenshots and hero GIF
```

## Rules

- **Two kinds of numbers** ([ADR 0002](adr/0002-decimal-money-float-simulation.md)): ledgers, schedules
  and taxes in `decimal.js`; Monte Carlo in `Float64Array`.
- **Signals everywhere** ([ADR 0001](adr/0001-angular-zoneless-signals.md)): zoneless, `OnPush`, state in
  a SignalStore per feature; heavy work never on the main thread.
- **Nothing leaves the browser** ([ADR 0003](adr/0003-local-first-no-backend.md)): the CSP's
  `connect-src` is `'self'` plus the opt-in NBP API; the e2e suite fails on any foreign request.
- **One language per file** ([ADR 0004](adr/0004-typed-messages-and-locale-urls.md)): texts in
  `core/i18n/messages.*.ts`, Polish at `/`, English at `/en`.

## Build and hosting

`pnpm build` runs `ng build` (hashed bundles, no critical-CSS inlining because of the CSP) and
`scripts/postbuild.mjs` (size budget 5 MB, `serve.json` for the local preview). Firebase Hosting serves
`dist/wealthlab/browser` with the headers of `firebase.json`; see [deployment.md](deployment.md).

## Offline and install (PWA)

The Angular service worker (`ngsw-config.json`) prefetches every hashed file of the build after the first
visit, so the app opens and works with no network; a new deploy is picked up on the next visit. The web
manifest and the icons in `public/icons/` (made by `scripts/icons.mjs` from `public/icon.svg`) let the
browser install it as an app. The worker caches only the app's own files, never the plan or a response
from another origin. `tests/e2e/offline.spec.ts` reloads the app with the network cut.

## First load

Every page in both languages is prerendered at build time (`@angular/ssr`, `outputMode: "static"`,
`src/main.server.ts`): the HTML already holds the page's text, and Angular hydrates it in the browser. The plan
is not in that HTML: it lives in this browser's IndexedDB, so a prerendered page says "opening your plan" until
the store has read it. Nothing runs on a server at run time; unknown paths get `index.csr.html`, which the
service worker also uses offline.

The first bundle holds Angular, the router and the shell (about 340 kB raw, 88 kB transferred); the
messages of one language, each page, the engine with its schema and storage, and ECharts are chunks loaded
when needed. Icons are plain `lucide` data drawn by one `svg[wlIcon]` directive. The four projections of
the overview run as separate tasks before the first render that needs them, so the page stays responsive.

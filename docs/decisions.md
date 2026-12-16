# Decisions

The index of architecture decision records in [adr/](adr/) and the other decisions about WealthLab, with
the date and the reason. A changed decision gets a new record; the old one only changes its status.

## Architecture decision records

| #    | Decision                                                                                                         | Status   |
| ---- | ---------------------------------------------------------------------------------------------------------------- | -------- |
| 0001 | [Angular, zoneless, with signals and NgRx SignalStore](adr/0001-angular-zoneless-signals.md)                     | accepted |
| 0002 | [Decimal money for ledgers, Float64Array for Monte Carlo](adr/0002-decimal-money-float-simulation.md)            | accepted |
| 0003 | [Local-first: no back end, no account, no telemetry](adr/0003-local-first-no-backend.md)                         | accepted |
| 0004 | [Typed message files and a locale prefix in the URL](adr/0004-typed-messages-and-locale-urls.md)                 | accepted |
| 0005 | [Native elements and the Angular CDK instead of a component library](adr/0005-native-elements-and-cdk-for-ui.md) | accepted |
| 0006 | [Tax rules as plugins per country and year](adr/0006-tax-plugins-per-country-and-year.md)                        | accepted |
| 0007 | [Scenarios as overlays on the baseline](adr/0007-scenarios-as-overlays.md)                                       | accepted |
| 0008 | [Monte Carlo on top of the deterministic plan](adr/0008-monte-carlo-model.md)                                    | accepted |
| 0009 | [Encrypted backups and share links without a server](adr/0009-backups-and-share-links.md)                        | accepted |

## Other decisions

| Date       | Decision                                                                                                            | Reason                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-14 | MIT, holder `DamReboot IT Damian Chabracki`; private until `v1.0.0`                                                 | the company's open-source products (`licenses.md`, `open-source.md`)                                                            |
| 2026-12-14 | Node 24 in `.nvmrc`, `engines` at least 22.22.3                                                                     | Angular 22 supports `^22.22.3 \|\| ^24.15.0`; 24 is the active LTS                                                              |
| 2026-12-14 | Unknown paths answer 200 with the app's own "page not found"                                                        | a single-page app on Firebase rewrites every unknown path to `index.csr.html`; departure from `testing.md` (real 404)           |
| 2026-12-14 | The e2e suite runs under the real CSP (`serve.json` written from `firebase.json` by `postbuild`)                    | a violation fails the tests before it reaches the demo                                                                          |
| 2026-12-14 | Critical CSS inlining off in the production build                                                                   | Angular's inliner adds an `onload` handler, which `script-src 'self'` blocks                                                    |
| 2026-12-15 | First-load budget warning at 400 kB raw (about 88 kB transferred); the plan loads after first paint                 | Angular and the router are most of it; icons are plain `lucide` data drawn by one directive, and each language is its own chunk |
| 2026-12-15 | Every page is prerendered at build time (`outputMode: "static"`), hydrated in the browser; no incremental hydration | the text of a page is in the HTML (first paint and LCP); incremental hydration needs inline event-replay scripts the CSP blocks |

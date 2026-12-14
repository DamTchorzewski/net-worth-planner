# WealthLab plan

Roadmap from an empty repository to the public `v1.0.0`, written on 2026-12-14 before any code. Each architecture
choice becomes an ADR in `docs/adr/` when it is built. Standards: `reops/standards/` (above all `open-source.md`,
`git.md`, `workflows.md`, `testing.md`, `accessibility.md`, `performance.md`, `security.md`).

## Product

**WealthLab** is a privacy-first financial planner that runs entirely in the browser: track net worth, model cash flow,
loans and taxes, compare up to four life scenarios side by side, and stress-test the plan with thousands of Monte Carlo
simulations, without an account and without connecting a bank.

- Repository: `net-worth-planner`, MIT, holder DamReboot IT Damian Chabracki, private until `v1.0.0`.
- About: `Privacy-first financial simulator & net worth planner. Compare parallel life scenarios and run Monte Carlo stress tests locally.`
- Topics: `angular`, `typescript`, `personal-finance`, `monte-carlo`, `fire`, `financial-planning`, `local-first`,
  `pwa`, `echarts`, `web-workers`, `signals`, `net-worth`.
- Competes with: ProjectionLab (paid, cloud), Actual Budget (budgeting, not planning), Monarch (paid, bank sync).
  The edge: free, local, scenario comparison and stress tests, tax profiles that include Polish rules.
- Live demo: `wealthlab.damreboot.pl` on Firebase Hosting, with a sample household preloaded.
- Not financial advice: the app and README say so; every tax rule cites its legal source and year.

## Scope of v1.0

**Must-have**

1. Net worth: accounts and assets (cash, ETFs, stocks, bonds incl. Polish treasury bonds, real estate, crypto, IKE/IKZE/
   PPK wrappers) vs liabilities (mortgage, leasing, instalments), multi-currency with dated FX rates (manual, or fetched
   from the NBP API only when the user turns it on), history snapshots.
2. Cash flow model: incomes, fixed and variable costs, inflation, raises, one-off events, savings goals; Sankey view.
3. Loans: amortisation schedules (equal and decreasing instalments), rate changes, overpayments with "shorter term" vs
   "lower instalment", comparison of both.

**Killer features**

1. **Multiverse**: up to four scenarios forked from the base plan ("30-year mortgage + 1500 overpayment" vs "rent and
   invest the difference" vs "own company + a sabbatical in 2029"), overlaid on one timeline, with the difference in
   net worth at 5, 10 and 20 years and the year one overtakes another.
2. **Monte Carlo and stress tests** in Web Workers: 1 000–10 000 paths across a worker pool, seeded and reproducible;
   return models: normal, fat-tailed (Student-t) and historical bootstrap; correlated assets; presets for a crash
   (-40 %), rates +3 pp, high inflation, 6 months without work; result = probability of success, fan chart (P10–P90),
   worst-case path, the year money runs out.
3. **Tax plugins**: typed, versioned per year, with tests from worked examples: Polish UoP (scale, tax-free amount,
   ZUS and health contributions), B2B flat 19 % and lump-sum (ryczałt) rates, capital gains (Belka 19 %), IKE/IKZE/PPK;
   a simple generic profile for other countries; a documented interface so others can add a country.
4. **CSV/OFX import** parsed only in the browser, with mapping presets for popular Polish banks and rules for
   categories; **zero-knowledge export**: the whole state as a JSON file encrypted with a passphrase (WebCrypto
   AES-GCM, key from Argon2id), and a **share link** that carries an anonymised scenario in the URL fragment (`#`,
   never sent to a server), amounts scaled to a chosen base.
5. **Offline PWA**, installable, works without network after the first visit.

**Not in v1.0**: bank connections, a back end or accounts, investment recommendations, mobile apps.

## Architecture

```
src/app/
  core/            shell, routing, theme, i18n (PL, EN), PWA, storage (Dexie)
  features/
    dashboard/  net-worth/  cashflow/  loans/  scenarios/  simulation/  taxes/  import-export/  settings/
  shared/          UI kit (Spartan UI + Tailwind), charts (ngx-echarts wrappers), formatters (Intl)
engine/            framework-free TypeScript library (own tests, no Angular import)
  money/           Money type on decimal.js, currencies, FX
  model/           household, accounts, flows, events, scenario fork/merge
  projection/      deterministic year/month projection (decimal)
  loans/           amortisation, overpayments
  tax/             plugin interface + PL plugins per year
  montecarlo/      return models, PRNG (seeded), Cholesky correlation, statistics (Float64Array)
  workers/         Comlink-exposed simulation entry points
```

- **Two kinds of numbers on purpose**: deterministic money (ledgers, schedules, taxes) uses `decimal.js`, because
  cents must add up; Monte Carlo uses `Float64Array`, because 10 000 paths × 50 years in decimals would take minutes
  and the statistical error is far larger than the floating-point one (ADR records this).
- State: NgRx SignalStore per feature, persisted to IndexedDB (Dexie) with a versioned schema and migrations; import
  and export validated with Zod.
- Angular zoneless, standalone components, signals everywhere, `OnPush`; heavy work never on the main thread
  (INP ≤ 200 ms while a simulation runs).

## Stack (check the current versions when bootstrapping)

Angular 21+ (zoneless, signals, standalone, the built-in Vitest runner), NgRx SignalStore, RxJS where streams fit,
Spartan UI (or PrimeNG if Spartan lacks a needed component; ADR), Tailwind CSS 4, Apache ECharts via ngx-echarts
(Sankey, fan charts, line/area), decimal.js, Comlink, Dexie, PapaParse, an OFX parser, Zod, an Argon2 WASM build,
`@angular/service-worker`. Tests: Vitest (engine and components), property tests (fast-check) for the engine,
Playwright e2e.

## Milestones

| #   | Branch                | Delivers                                                                                                                  | Done when                                                            |
| --- | --------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| M0  | `chore/bootstrap`     | Angular workspace per standards, CI, `.github/` community files, docs skeleton, ADR 0001-0003, design tokens, shell, i18n | `pnpm check` and CI green                                            |
| M1  | `feat/engine-core`    | Money/FX, household model, deterministic projection, loans with overpayments                                              | worked examples (bank schedules) match to the cent                   |
| M2  | `feat/net-worth`      | accounts, assets, liabilities, snapshots, dashboard, persistence                                                          | e2e add/edit/delete survives reload                                  |
| M3  | `feat/cashflow-taxes` | flows, events, inflation, Sankey, PL tax plugins 2026 (+ generic)                                                         | tax tests from official examples, sources cited                      |
| M4  | `feat/multiverse`     | scenario fork/compare (up to 4), overlay chart, difference tables                                                         | compare view stays under 100 ms per interaction                      |
| M5  | `feat/monte-carlo`    | worker pool, return models, stress presets, fan chart, success probability                                                | 10 000 paths × 50 years < 3 s on a mid laptop; seeded results stable |
| M6  | `feat/import-export`  | CSV/OFX import with bank presets, encrypted export/import, share link                                                     | round-trip tests; nothing leaves the browser (network test)          |
| M7  | `chore/launch`        | PWA, a11y light/dark, Lighthouse, sample household, README with hero GIF, docs, `v1.0.0`                                  | `open-source.md` launch checklist complete                           |

## Risks

| Risk                             | Answer                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------- |
| tax rules change every year      | plugins versioned per year with tests; a banner when the year's rules are missing |
| users read results as advice     | disclaimer, assumptions panel next to every result, editable parameters           |
| historical return data licensing | parametric models by default; bootstrap only from data with a clear license       |
| large state in IndexedDB         | snapshots compacted, export/import tested with a 20-year household                |

## Owner steps

Create the Firebase project and the `wealthlab.damreboot.pl` DNS record; GitHub settings from `docs/repository.md`;
switching to public at the launch.

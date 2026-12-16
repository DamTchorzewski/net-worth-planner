<h1 align="center"><img src="docs/images/logo.svg" alt="" width="40" height="40" align="absmiddle"> WealthLab</h1>

<p align="center"><b>Plan your money privately in your browser: where you stand today, four possible futures side by side and how well each survives bad markets.</b><br>
Net worth, cash flow, loans and Polish 2026 taxes, scenario paths on one chart and 10 000 Monte Carlo paths in seconds, with no account, no bank connection and nothing sent to a server.</p>

<p align="center">
  <a href="https://github.com/DamTchorzewski/net-worth-planner/actions/workflows/deploy.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/DamTchorzewski/net-worth-planner/deploy.yml?branch=main&style=flat&label=CI"></a>
  <a href="https://github.com/DamTchorzewski/net-worth-planner/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/DamTchorzewski/net-worth-planner?style=flat&color=7c6cff"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-7c6cff?style=flat"></a>
  <a href="https://angular.dev"><img alt="Angular 22" src="https://img.shields.io/badge/Angular-22-7c6cff?style=flat"></a>
  <a href="https://web.dev/explore/progressive-web-apps"><img alt="PWA: installable, offline" src="https://img.shields.io/badge/PWA-installable%2C%20offline-7c6cff?style=flat"></a>
  <a href="https://wealthlab.damreboot.pl"><img alt="Live demo" src="https://img.shields.io/badge/demo-wealthlab.damreboot.pl-7c6cff?style=flat"></a>
</p>

<p align="center">
  <img src="docs/images/hero.gif" alt="The overview of the sample household with four paths, a path picked in the switcher, the stress test running 10 000 paths, the year's cash flow as a Sankey and the overview again in the light theme" width="860">
</p>

> **Status:** `v1.0.0` (2026-12-16), live at [wealthlab.damreboot.pl](https://wealthlab.damreboot.pl); what works
> and what is left is in [docs/status.md](docs/status.md). WealthLab is a planning tool, not financial advice.

## Features

- **Net worth today**: accounts, investments and property in several currencies (dated rates, optional NBP rates),
  debts, quarterly snapshots and the history chart.
- **Cash flow**: incomes, expenses, contributions to IKE, IKZE, PPK and savings, one-off events, and the year as a
  Sankey diagram.
- **Loans**: equal or decreasing instalments, rate changes, overpayments that shorten the term or lower the
  instalment, side by side.
- **Taxes**: Polish 2026 rules per person (scale, flat 19 %, lump sum, ZUS and health contributions, PPK, IKZE, Belka)
  or one generic rate, with the rules and their sources shown ([docs/taxes.md](docs/taxes.md)).
- **Up to four futures**: paths forked from the plan, each storing only what it changes, on one chart with the
  difference at 5, 10 and 20 years and the year one pulls ahead ([ADR 0007](docs/adr/0007-scenarios-as-overlays.md)).
- **Stress test**: 10 000 seeded Monte Carlo paths in Web Workers, normal or fat-tailed returns with correlated
  assets, a P10–P90 fan chart, the chance of success and four stress tests with a verdict
  ([ADR 0008](docs/adr/0008-monte-carlo-model.md)).
- **Your data, your file**: JSON and encrypted backups (Argon2id + AES-GCM), CSV of the projection, share links in
  the URL fragment with names hidden and amounts scaled, CSV/OFX bank statements read in the browser
  ([docs/import-export.md](docs/import-export.md)).
- **Private and offline**: IndexedDB on your device, a CSP that allows no other origin, an installable app that
  works offline after the first visit; Polish and English, light and dark, tested for WCAG 2.2 AA.

## How it compares

Checked on the vendors' pages on 2026-12-15; prices and plans change, so check their sites.

|                     | WealthLab                       | ProjectionLab                                | Monarch                   |
| ------------------- | ------------------------------- | -------------------------------------------- | ------------------------- |
| Price               | free, MIT                       | free Basic; Premium $129 a year              | from $99.99 a year (Core) |
| Account             | none                            | sign-up                                      | sign-up                   |
| Where the plan is   | your browser (IndexedDB)        | their service                                | their service             |
| Monte Carlo         | yes, 10 000 seeded paths        | yes                                          | not listed                |
| Scenario comparison | up to four paths on one chart   | What-If Scenarios and Compare Mode (Premium) | not listed                |
| Bank data           | statements imported as files    | not listed                                   | live bank connections     |
| Polish taxes        | 2026 rules, IKE/IKZE/PPK, Belka | not listed                                   | not listed                |

## About

This repository, `net-worth-planner`, is the source of WealthLab, a privacy-first financial planner that runs
entirely in the browser: there is no server, no account and no tracking, and the plan never leaves your device
unless you export it ([docs/privacy.md](docs/privacy.md)).

- **Local-first**: the Content-Security-Policy allows no other origin, and the end-to-end tests fail on any request
  that leaves the app.
- **Exact money**: ledgers, loan schedules and taxes use decimal arithmetic, checked against worked examples to the
  cent; only the Monte Carlo paths use floating point ([ADR 0002](docs/adr/0002-decimal-money-float-simulation.md)).
- **Two languages**: Polish at `/`, English at `/en`.

## Tech stack

|         |                                                                                            |
| ------- | ------------------------------------------------------------------------------------------ |
| Stack   | Angular 22 (zoneless, signals, standalone), TypeScript 6, NgRx SignalStore                 |
| UI      | Tailwind CSS 4 with own tokens, native elements + Angular CDK, Lucide icons, ECharts 6     |
| Engine  | framework-free TypeScript in `engine/`: decimal.js, Zod, seeded Monte Carlo in Web Workers |
| Data    | IndexedDB, Argon2id + AES-GCM (WebCrypto) for encrypted backups, Angular service worker    |
| Tests   | Vitest, fast-check, Playwright, axe-core                                                   |
| Hosting | Firebase Hosting (static, no back end)                                                     |

Code, comments, documentation and commits are in English; the app speaks Polish and English.

## Screenshots

Each shot follows your GitHub theme (light or dark).

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshots/overview-dark.png"><img src="docs/images/screenshots/overview-light.png" alt="The overview: the sample banner, the path switcher, the projection with the P10–P90 band and the chance of success" width="49%"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshots/simulation-dark.png"><img src="docs/images/screenshots/simulation-light.png" alt="The stress test: run settings, the chance of success, the fan chart and the four stress tests" width="49%"></picture>
</p>
<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshots/scenarios-dark.png"><img src="docs/images/screenshots/scenarios-light.png" alt="Scenarios: four paths on one chart and the difference table" width="49%"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshots/cashflow-dark.png"><img src="docs/images/screenshots/cashflow-light.png" alt="Cash flow: the year's figures and the Sankey diagram" width="49%"></picture>
</p>
<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshots/mobile-overview-dark.png"><img src="docs/images/screenshots/mobile-overview-light.png" alt="The overview on a phone" width="24%"></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshots/mobile-simulation-dark.png"><img src="docs/images/screenshots/mobile-simulation-light.png" alt="The stress test on a phone" width="24%"></picture>
</p>

The shots and the GIF are the production build with the invented sample household (`node scripts/screenshots.mjs`,
`node scripts/hero.mjs`); every page in both themes is in [docs/images/screenshots/](docs/images/screenshots/).

## Quick start

Open the live demo at [wealthlab.damreboot.pl](https://wealthlab.damreboot.pl) (a sample household to explore), or
run it yourself:

```bash
git clone https://github.com/DamTchorzewski/net-worth-planner && cd net-worth-planner
pnpm install
pnpm dev        # http://localhost:4200
```

Requirements: Node 24 (`.nvmrc`; at least 22.22.3) and pnpm 11.18.0 (`packageManager`).

## Scripts

| Command                | Does                                                        |
| ---------------------- | ----------------------------------------------------------- |
| `pnpm dev`             | development server                                          |
| `pnpm build`           | production build, size budget, `serve.json` for the preview |
| `pnpm preview`         | serves the build on port 4300 with the production headers   |
| `pnpm check`           | format, lint, typecheck, unit tests                         |
| `pnpm test:e2e`        | Playwright end-to-end tests                                 |
| `pnpm deploy:firebase` | build, deploy to Firebase Hosting, health check             |
| `pnpm health`          | read-only check of the live demo                            |
| `pnpm changelog`       | regenerates `CHANGELOG.md` with git-cliff                   |

## Configuration

The app reads no environment variable. The deploy scripts and workflows use the names in
[`.env.example`](.env.example); the table is in [docs/deployment.md](docs/deployment.md#variables).

## Structure

```
src/app/core/        shell, i18n (★ messages.pl.ts, messages.en.ts), theme
src/app/features/    one folder per page
src/app/shared/      UI kit and chart wrappers
src/styles.css       ★ design tokens
engine/              framework-free calculation engine
tests/e2e/           Playwright tests
scripts/             postbuild, deploy, health, release package
docs/                documentation and ADRs
```

The layers (pages, store, engine, workers, storage) and the rules between them are in
[docs/architecture.md](docs/architecture.md); every structural choice has a record in [docs/adr/](docs/adr/).

## Branches and workflows

Branches, pull requests and commits follow `reops/standards/git.md`; the workflows follow
`workflows.md` and `firebase-hosting.md`. **Departures from the standards (and why):**

- An unknown path answers 200 with the app's own "page not found" view: a single-page app on Firebase
  rewrites every path to `index.html`.

## Documentation

| File                                           | Covers                                            |
| ---------------------------------------------- | ------------------------------------------------- |
| [DESIGN.md](DESIGN.md)                         | the visual direction, palette, type and libraries |
| [docs/plan.md](docs/plan.md)                   | the roadmap to `v1.0.0`                           |
| [docs/status.md](docs/status.md)               | what works and what waits, dated                  |
| [docs/architecture.md](docs/architecture.md)   | how it is built                                   |
| [docs/decisions.md](docs/decisions.md)         | index of the ADRs and other decisions             |
| [docs/adr/](docs/adr/)                         | architecture decision records                     |
| [docs/engine.md](docs/engine.md)               | money, loans, projection: rules and tests         |
| [docs/taxes.md](docs/taxes.md)                 | tax profiles, Polish 2026 rules, adding a country |
| [docs/import-export.md](docs/import-export.md) | backups, encryption, share links, bank statements |
| [docs/frontend.md](docs/frontend.md)           | design direction, tokens, shell                   |
| [docs/testing.md](docs/testing.md)             | the test suites and how to run them               |
| [docs/deployment.md](docs/deployment.md)       | hosting, workflows, variables, releases, rollback |
| [docs/privacy.md](docs/privacy.md)             | what is stored and what is sent                   |
| [docs/repository.md](docs/repository.md)       | GitHub About and the owner's settings checklist   |

## Contributing

Contributions are welcome: read [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md), and look for issues labelled
`good first issue`. A new country's taxes is a plugin ([docs/taxes.md](docs/taxes.md)). Security reports:
[.github/SECURITY.md](.github/SECURITY.md).

## License

[MIT](LICENSE) © 2026 DamReboot IT Damian Chabracki.

---

<p align="center"><a href="https://damreboot.pl"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/company-dark.svg"><img src="docs/images/damreboot/company-light.svg" alt="damreboot.pl: company website" height="36"></picture></a><a href="https://www.linkedin.com/in/damian-tchorzewski-3b2388275/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/linkedin-dark.svg"><img src="docs/images/damreboot/linkedin-light.svg" alt="LinkedIn: let's connect" height="36"></picture></a><a href="mailto:damianchabracki@gmail.com"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/email-dark.svg"><img src="docs/images/damreboot/email-light.svg" alt="E-mail: write to me" height="36"></picture></a></p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/engineered-dark.svg"><img src="docs/images/damreboot/engineered-light.svg" alt="" height="33" align="middle"></picture> Engineered by <b>Damian Chabracki</b> (DamReboot IT)
</p>

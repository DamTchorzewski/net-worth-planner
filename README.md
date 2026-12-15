<h1 align="center">WealthLab</h1>

<p align="center"><b>Plan your money in your browser: net worth, cash flow, loans and Polish taxes, up to four futures side by side, and thousands of Monte Carlo stress tests, with no account and no bank connection.</b></p>

<p align="center">
  <a href="https://github.com/DamTchorzewski/net-worth-planner/actions/workflows/deploy.yml"><img alt="Build & Deploy" src="https://img.shields.io/github/actions/workflow/status/DamTchorzewski/net-worth-planner/deploy.yml?branch=main&style=flat&label=build"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-17695e?style=flat"></a>
  <img alt="Angular 22" src="https://img.shields.io/badge/Angular-22-dd0031?style=flat">
</p>

> **Status:** in development towards `v1.0.0`; see [docs/status.md](docs/status.md). Not financial advice.

## About

WealthLab is a privacy-first financial planner that runs entirely in the browser. Your plan lives in
IndexedDB on your device; there is no server, no account and no tracking.

- **Local-first**: the Content-Security-Policy allows no other origin, and the end-to-end tests fail on
  any request that leaves the app ([docs/privacy.md](docs/privacy.md)).
- **Exact money**: ledgers, loan schedules and taxes use decimal arithmetic, checked against worked
  examples to the cent.
- **Two languages**: Polish at `/`, English at `/en`.
- **Not advice**: WealthLab is a planning tool; every result depends on assumptions you can see and edit.

## Tech stack

|         |                                                                                      |
| ------- | ------------------------------------------------------------------------------------ |
| Stack   | Angular 22 (zoneless, signals, standalone), TypeScript 6, NgRx SignalStore           |
| UI      | Tailwind CSS 4 with own tokens, native elements + Angular CDK, Lucide icons, ECharts |
| Data    | IndexedDB (Dexie), decimal.js, Zod                                                   |
| Tests   | Vitest, fast-check, Playwright, axe-core                                             |
| Hosting | Firebase Hosting (static, no back end)                                               |

Code, docs and commits are in English; the app speaks Polish and English.

## Quick start

```bash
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

See [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md).

## License

[MIT](LICENSE) © 2026 DamReboot IT Damian Chabracki.

---

<p align="center"><a href="https://damreboot.pl"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/company-dark.svg"><img src="docs/images/damreboot/company-light.svg" alt="damreboot.pl: company website" height="36"></picture></a><a href="https://www.linkedin.com/in/damian-tchorzewski-3b2388275/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/linkedin-dark.svg"><img src="docs/images/damreboot/linkedin-light.svg" alt="LinkedIn: let's connect" height="36"></picture></a><a href="mailto:damianchabracki@gmail.com"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/email-dark.svg"><img src="docs/images/damreboot/email-light.svg" alt="E-mail: write to me" height="36"></picture></a></p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/damreboot/engineered-dark.svg"><img src="docs/images/damreboot/engineered-light.svg" alt="" height="33" align="middle"></picture> Engineered by <b>Damian Chabracki</b> (DamReboot IT)
</p>

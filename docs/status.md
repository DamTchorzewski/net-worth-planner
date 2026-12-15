# Status

What works, what waits and what is missing in WealthLab, as of **2026-12-15**. The plan is
[plan.md](plan.md); each milestone lands as one pull request into `develop`.

## Milestones

| #   | Branch                | State       | Notes                                                                    |
| --- | --------------------- | ----------- | ------------------------------------------------------------------------ |
| M0  | `chore/bootstrap`     | merged (#1) | workspace, CI, community files, docs, ADR 0001–0005, tokens, shell, i18n |
| M1  | `feat/engine-core`    | merged (#2) | Money, FX, household schema, loans, projection                           |
| M2  | `feat/net-worth`      | merged (#3) | persistence, overview, net worth, loans, settings, NBP opt-in            |
| M3  | `feat/cashflow-taxes` | merged (#4) | flows, events, savings contributions, Sankey, Polish 2026 taxes, generic |
| M4  | `feat/multiverse`     | merged (#6) | paths as overlays, overlay chart, difference table, path editor          |
| M5  | `feat/monte-carlo`    | merged (#7) | seeded worker Monte Carlo, fan chart, chance of success, stress verdicts |
| M6  | `feat/import-export`  | in review   | backups, encrypted backups, share links, bank statements                 |
| M7  | `chore/launch`        | not started |                                                                          |

## Works

- The DESIGN.md look ("Deep Space Ink", OKLCH tokens, Inter and JetBrains Mono, ECharts theme) on the
  shell and every page; the overview follows the concept (switcher, pins, goal ring, Sankey, path card).

- Angular 22.3 zoneless shell: sidebar (dialog on phones), skip link, Polish at `/`, English at `/en`,
  theme system/light/dark without a flash, placeholder pages for every section.
- `pnpm check` (format, lint, three typechecks, engine and app tests) and `pnpm test:e2e` (smoke, axe in
  both themes, no foreign requests, reduced motion, shell flows) under the production CSP.
- Workflows: CI, Build & Deploy, Weekly, Release.
- Engine: exact `Money` and dated FX, the household schema (Zod), loan schedules (equal/decreasing,
  30/360 or actual/365, rate changes, overpayments in both modes), the yearly projection with shortfalls
  ([engine.md](engine.md)).
- The plan is stored in IndexedDB (Dexie) and saved after every change; a first visit gets the sample
  household (names in the visitor's language), which can be kept or swapped for an empty plan.
- Overview, Net worth (assets, liabilities, allocation, snapshots, exchange rates, NBP opt-in), Loans
  (schedule by year, overpayment simulator: shorter term vs lower instalment, saved to the plan) and
  Settings (assumptions, data reset and deletion).
- Cash flow (Sankey of the year, incomes, expenses, contributions to IKE/IKZE/savings, one-off events)
  and Taxes (none, Polish 2026 rules per person with PPK, IKZE and Belka, or a generic rate; rules and
  sources shown, [taxes.md](taxes.md)).
- Scenarios: up to three paths forked from the plan, each storing only its differences
  ([ADR 0007](adr/0007-scenarios-as-overlays.md)), on one chart and in a difference table; the overview
  highlights the chosen path.
- Stress test: seeded Monte Carlo in workers (10 000 paths in about a second in the browser,
  [ADR 0008](adr/0008-monte-carlo-model.md)), fan chart, chance of success, four stress tests with
  verdicts; the overview shows the P10–P90 band, the chance ring and the verdicts.
- Import & export: JSON and encrypted backups (Argon2id + AES-GCM), the projection as CSV, share links
  in the URL fragment, CSV/OFX bank statements summarised into monthly flows
  ([import-export.md](import-export.md)).

## Waits for the owner

- Firebase project, the `wealthlab.damreboot.pl` DNS record, the `production` environment
  ([deployment.md](deployment.md#first-deploy-owner)).
- GitHub settings from [repository.md](repository.md#owner-checklist).

## Launch checklist

From `open-source.md`; ticked when true.

- [ ] `v1.0.0` released through `release.yml`; CI green on `main`; no open `blocker` bug
- [ ] README with the hero GIF, badges and a working live demo
- [ ] `docs/`: architecture, key ADRs, configuration, deployment, privacy, status
- [x] community files and issue forms in `.github/`
- [ ] labels created (owner)
- [ ] social preview, About, Discussions on, Wiki off (owner)
- [ ] security: Private vulnerability reporting, CodeQL, Dependabot, secret scanning (owner);
      `pnpm audit --prod` clean
- [ ] release zip with checksums
- [ ] `gitleaks detect` over the history before the switch to public
- [ ] the owner switches the repository to Public and adds it to the profile README

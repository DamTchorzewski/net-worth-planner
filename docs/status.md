# Status

What works, what waits and what is missing in WealthLab, as of **2026-12-16**. The plan is
[plan.md](plan.md); each milestone lands as one pull request into `develop`.

## Milestones

| #   | Branch                   | State        | Notes                                                                    |
| --- | ------------------------ | ------------ | ------------------------------------------------------------------------ |
| M0  | `chore/bootstrap`        | merged (#1)  | workspace, CI, community files, docs, ADR 0001–0005, tokens, shell, i18n |
| M1  | `feat/engine-core`       | merged (#2)  | Money, FX, household schema, loans, projection                           |
| M2  | `feat/net-worth`         | merged (#3)  | persistence, overview, net worth, loans, settings, NBP opt-in            |
| M3  | `feat/cashflow-taxes`    | merged (#4)  | flows, events, savings contributions, Sankey, Polish 2026 taxes, generic |
| M4  | `feat/multiverse`        | merged (#6)  | paths as overlays, overlay chart, difference table, path editor          |
| M5  | `feat/monte-carlo`       | merged (#7)  | seeded worker Monte Carlo, fan chart, chance of success, stress verdicts |
| M6  | `feat/import-export`     | merged (#8)  | backups, encrypted backups, share links, bank statements                 |
| M7  | `chore/launch`           | merged (#9)  | PWA, prerendering, first-load budget, keyless deploy, README, launch     |
| —   | `perf/mobile-lighthouse` | merged (#10) | first paint before the app, stress tests in a worker, shared caches      |

## Works

- The DESIGN.md look ("Deep Space Ink", OKLCH tokens, Inter and JetBrains Mono, ECharts theme) on the
  shell and every page; the overview follows the concept (switcher, pins, goal ring, Sankey, path card).
- Second concept pass (2026-12-17, [concept-review.md](concept-review.md)): the phone layout with a bottom tab
  bar (Multiverse, Monte Carlo, Cash flow, Paths), tiles and path chips, the Monte Carlo tab, swipeable path
  cards; the overview's run button runs the simulation in place; the safe withdrawal rate; the Sankey splits
  savings by account kind; the chart's Export (SVG, CSV) and View (today's money, range) menus.
- Third concept pass (2026-12-18): no sidebar, one top bar with the KPIs and a menu; every path with its own
  P10–P90 band, the legend box, the year card and labelled pins; the Monte Carlo panel's long sentences in info
  buttons; the "cashflow stream & milestones" card; the phone tabs' own titles and coloured flow nodes.

- Angular 22.3 zoneless shell: top bar with a menu dialog (a tab bar on phones), skip link, Polish at `/`, English at `/en`,
  theme system/light/dark without a flash.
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
  ([import-export.md](import-export.md)); a share link can hide names and scale the amounts.
- Launch: an installable app that works offline after the first visit, every page prerendered and hydrated,
  a first load of 88 kB transferred, the README with a hero GIF of a real session, screenshots of every
  page in both themes, the social preview, keyless deploys (Workload Identity Federation).

## Waits for the owner

- The release: the owner gave the word on 2026-12-16; merging the release pull request `develop` → `main`
  deploys [wealthlab.damreboot.pl](https://wealthlab.damreboot.pl) and the tag `v1.0.0` publishes the release.
- GitHub settings from [repository.md](repository.md#owner-checklist), the social preview upload and the switch
  to public.

## Known gaps

- Lighthouse mobile Performance is 94–99 on Loans, Taxes, Cash flow, Import & export and Settings, 91–93 on
  Net worth and 88–93 on the overview, Scenarios and the stress test, against the 95 of `performance.md`
  (FCP and LCP 0.8 s on every page, the other categories 100; [testing.md](testing.md#lighthouse)). The rest is
  the decimal projection of four paths on the main thread; moving projections into a worker would close it.
  The owner accepted these numbers for `v1.0.0` (2026-12-16).

## Launch checklist

From `open-source.md`; ticked when true.

- [ ] `v1.0.0` released through `release.yml`; CI green on `main`; no open `blocker` bug
- [ ] README with the hero GIF, badges and a working live demo (README done; the demo goes up with the release)
- [x] `docs/`: architecture, key ADRs, configuration, deployment, privacy, status
- [x] community files and issue forms in `.github/`
- [x] labels created (owner, 2026-12-15)
- [ ] social preview upload (`docs/images/social-preview.png` ready) and Discussions on (owner, at the switch);
      About and Wiki off done (2026-12-15)
- [ ] security: Dependabot alerts and security updates on (2026-12-15), `pnpm audit --prod` clean (2026-12-16);
      Private vulnerability reporting, CodeQL and secret scanning wait for the switch to public (owner)
- [x] release zip with checksums (`release.yml`, proven with `v1.0.0-rc.1`)
- [x] `gitleaks detect` over the history: 89 commits, no leaks (2026-12-16); run again just before the switch
- [ ] the owner switches the repository to Public and adds it to the profile README

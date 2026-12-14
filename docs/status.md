# Status

What works, what waits and what is missing in WealthLab, as of **2026-12-14**. The plan is
[plan.md](plan.md); each milestone lands as one pull request into `develop`.

## Milestones

| #   | Branch                | State       | Notes                                                                    |
| --- | --------------------- | ----------- | ------------------------------------------------------------------------ |
| M0  | `chore/bootstrap`     | in review   | workspace, CI, community files, docs, ADR 0001–0005, tokens, shell, i18n |
| M1  | `feat/engine-core`    | not started |                                                                          |
| M2  | `feat/net-worth`      | not started |                                                                          |
| M3  | `feat/cashflow-taxes` | not started |                                                                          |
| M4  | `feat/multiverse`     | not started |                                                                          |
| M5  | `feat/monte-carlo`    | not started |                                                                          |
| M6  | `feat/import-export`  | not started |                                                                          |
| M7  | `chore/launch`        | not started |                                                                          |

## Works

- Angular 22.3 zoneless shell: sidebar (dialog on phones), skip link, Polish at `/`, English at `/en`,
  theme system/light/dark without a flash, placeholder pages for every section.
- `pnpm check` (format, lint, three typechecks, engine and app tests) and `pnpm test:e2e` (smoke, axe in
  both themes, no foreign requests, reduced motion, shell flows) under the production CSP.
- Workflows: CI, Build & Deploy, Weekly, Release.
- Engine: exact `Money` and dated FX, the household schema (Zod), loan schedules (equal/decreasing,
  30/360 or actual/365, rate changes, overpayments in both modes), the yearly projection with shortfalls
  ([engine.md](engine.md)).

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

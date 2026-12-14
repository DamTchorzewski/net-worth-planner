# Contributing to WealthLab

Thank you for helping. WealthLab is a local-first planner: every change keeps the promise that nothing
leaves the browser, and every money figure adds up to the cent.

## Set up

Requirements: Node 24 (`.nvmrc`, at least 22.22.3) and pnpm 11.18.0 (`corepack enable`).

```bash
pnpm install
pnpm dev            # http://localhost:4200 (Polish), http://localhost:4200/en (English)
```

## The checks

Run them before you open a pull request; CI runs the same ones.

```bash
pnpm check          # format, lint, types, engine and app unit tests
pnpm test:e2e       # Playwright: smoke, WCAG 2.2 AA in both themes, no foreign requests
```

- Engine code (`engine/`) is framework-free TypeScript with tests next to it (`*.test.ts`). Money uses
  `decimal.js`; a calculation comes with a worked example in its test.
- A tax rule cites its legal source and year in the code and in the tax documentation.
- Texts live in `src/app/core/i18n/messages.*.ts`, never in components; both languages in one change.

## Branches and commits

- Branch from `develop` as `<type>/<topic>` (`feat/ike-limits`, `fix/loan-rounding`) and open the pull
  request into `develop`.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org) (checked by commitlint):
  `feat(loans): compare shorter term with lower instalment`. English, imperative, at most 100 characters.
- One logical change per commit; the pull request body says What, Why, Checked and Heads-up.

More: [docs/architecture.md](../docs/architecture.md), [docs/testing.md](../docs/testing.md),
[docs/adr/](../docs/adr/).

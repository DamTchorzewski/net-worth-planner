# Native elements and the Angular CDK instead of a component library

Status: accepted
Date: 2026-12-14

## Context

The plan named Spartan UI (or PrimeNG) for the UI kit. Spartan 1.11 supports Angular 22: `brain` gives
headless primitives, `helm` gives styled components that its CLI copies into the project. The CLI
depends on Nx; the helm styles are built around shadcn tokens. The standards ask for native elements
first (accessibility.md) and WCAG 2.2 AA in two themes, proved by axe.

## Decision

- Build the small kit WealthLab needs (button, field, segmented control, table, dialog, tabs, tooltip)
  on native elements (`<dialog>`, `<select>`, `<details>`, radio groups, `<table>`) styled with the
  project's Tailwind tokens in `src/styles.css`.
- Use `@angular/cdk` for what has no native element: overlay positioning, focus trap, live announcer,
  virtual scrolling of long transaction lists.
- Revisit Spartan `brain` only if a primitive (combobox, date picker) becomes worth its dependency.

## Consequences

- Fewer dependencies and no copied component code to keep in sync with a CLI.
- Accessibility rests on the platform plus our tests, not on a library's promises.

## Alternatives considered

- **Spartan helm via its CLI**: pulls Nx into an Angular CLI workspace; shadcn tokens would sit next to
  ours.
- **PrimeNG**: complete, but heavy and themed its own way; the look would read as a stock admin panel.

# Angular, zoneless, with signals and NgRx SignalStore

Status: accepted
Date: 2026-12-14

## Context

WealthLab is a single-page app with heavy interactive views (scenario comparison, charts that follow
every input) and long calculations. The plan asks for an INP of at most 200 ms while a simulation runs.
Angular 22.3 (December 2026) is zoneless by default, has signal inputs, `linkedSignal`, `resource` and
the built-in Vitest runner.

## Decision

- Angular 22 standalone components, `provideZonelessChangeDetection()`, `OnPush` everywhere (eslint
  enforces it), signals for all state, RxJS only where a stream fits (router events, worker progress).
- State per feature in an NgRx SignalStore (`@ngrx/signals` 22), persisted to IndexedDB.
- Calculations live in `engine/`, a framework-free TypeScript library with its own Vitest suite; eslint
  forbids Angular, RxJS, NgRx and Dexie imports there, so the engine runs the same in a Web Worker,
  in a test and in the app.

## Consequences

- No zone.js in the bundle; change detection runs only where a signal changed.
- Two test runners: `vitest` for the engine (fast, node), `ng test` for components.
- Third-party Angular libraries must work without zone.js (ngx-echarts 22 does).

## Alternatives considered

- **Zone-based Angular**: more magic, larger bundle, no gain for a new app.
- **Global NgRx Store with effects**: more ceremony than a per-feature SignalStore for a local-only app.
- **Engine inside `src/app`**: tempting, but nothing would stop a component import from creeping in and
  the workers would pull Angular code.

# Decimal money for ledgers, Float64Array for Monte Carlo

Status: accepted
Date: 2026-12-14

## Context

Two kinds of numbers live in WealthLab. Ledgers, loan schedules and taxes must add up to the cent: a
mortgage schedule that drifts by 0.01 PLN from the bank's is a bug users notice. A Monte Carlo run of
10 000 paths over 50 years is 500 000 path-years per asset, and its statistical error (a percent or more)
is far larger than any floating-point error.

## Decision

- Deterministic money (accounts, flows, schedules, taxes, projections) uses `decimal.js` through the
  engine's `Money` type: an amount and an ISO 4217 currency, rounding only at defined points (half-up to
  the cent for instalments and taxes, as banks and the tax code do).
- Monte Carlo uses `Float64Array` buffers and plain `number` arithmetic in Web Workers. Its inputs are
  converted from decimals once; its outputs are statistics (percentiles, probabilities), never ledger
  entries.

## Consequences

- Every engine function says which world it is in; converting between them happens at one boundary
  (`engine/montecarlo/inputs.ts`).
- The deterministic projection is slower than float math; it runs per year (at most ~100 steps), so it
  stays under a millisecond per scenario.

## Alternatives considered

- **Integers in grosze (bigint or number)**: exact for sums, awkward for rates, percentages and division.
- **Decimals everywhere**: 10 000 × 50 × several assets in decimal.js takes tens of seconds.
- **Floats everywhere**: cents drift in amortisation schedules and tax brackets.

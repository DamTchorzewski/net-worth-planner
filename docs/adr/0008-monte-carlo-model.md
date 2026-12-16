# Monte Carlo on top of the deterministic plan

Status: accepted
Date: 2026-12-15

## Context

The stress test must answer "how often does the plan hold" fast (10 000 paths × 50 years in under
3 s), give the same answer for the same seed on any device, and agree with the deterministic plan
when nothing is random. Taxes, loans and Polish tax wrappers live in the decimal projection and must
not be re-implemented in float code.

## Decision

- The decimal projection runs once per path of the plan; its yearly cash flows, deposits, liabilities
  and start balances become plain numbers (`simInput`, the one boundary of ADR 0002). Only market
  returns are random.
- Every account earns its expected return plus a shock of its kind's volatility. Kinds share one shock
  per market class (cash, bonds, equity, property, crypto, other), correlated through a fixed matrix
  (Cholesky). Two models: normal and fat-tailed (Student t with 5 degrees of freedom, scaled to the
  same volatility).
- Each path has its own xoshiro128** stream derived from the seed and its index, so results do not
  depend on how many workers share the run. A pool of module workers (cores − 1, at most four) runs
  slices; the buffers come back as transferables.
- A year mirrors the projection exactly (growth, Belka on taxed interest, deposits, surplus to the main
  account, deficit drawn from liquid money in the same order); with zero volatility every path equals
  the projection, and a test holds it to that.
- Stress tests change the plan, not the model: a crash forces class returns in the first full year;
  rates +3 points, a price shock (+10 % indexed costs, pay unchanged) and six months without the
  largest income are households run through the projection. Verdicts: safe from 85 % of paths
  holding, at risk below 60 %.

## Consequences

- One plan change costs one projection per stress case plus the float runs: the overview's quick run
  (2 000 paths and 4 × 1 000 stress paths) takes well under a second in the browser.
- Incomes, inflation and interest rates are not random; a path fails only when liquid money runs out.
  The page says so.

## Alternatives considered

- **Historical bootstrapping**: honest about fat tails, but Polish series are short and the data
  would have to ship with the app.
- **Random inflation and wages**: closer to life, but every path would need a decimal projection
  (taxes depend on income), far beyond the time budget.

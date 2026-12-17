# Engine

The calculation core in `engine/`: what it computes, the conventions behind each number and how it is
tested. It is framework-free TypeScript ([ADR 0001](adr/0001-angular-zoneless-signals.md)); the app, the
workers and the tests import it the same way (`@engine/...`). Architecture overview:
[architecture.md](architecture.md).

## Money (`engine/money/`)

- `Money`: an exact amount (decimal.js, 40 significant digits) in one ISO 4217 currency. Mixing currencies
  throws; `round()` is half-up to the minor unit (0.005 PLN → 0.01 PLN), the way banks and the Polish tax
  code round. `allocate(n)` splits an amount into parts that add up to the grosz.
- `FxTable`: dated rates. A conversion on a date uses the latest rate on or before it (as the NBP mid
  rate of the last business day applies), inverts a reverse pair, and crosses through a common currency.
- Floats only for charts and the Monte Carlo inputs ([ADR 0002](adr/0002-decimal-money-float-simulation.md)).

## Household (`engine/model/household.ts`)

A plan is plain JSON validated by a Zod schema at every border (storage, import, share link): people,
accounts (kind, IKE/IKZE/PPK wrapper, currency, balance, expected return), liabilities (a scheduled loan
or a plain balance), flows (income or expense, monthly or yearly, active months, growth), one-off events,
goals, FX rates, net-worth snapshots and assumptions (inflation, the main account). Amounts are decimal
strings, never floats. `HOUSEHOLD_VERSION` changes with a migration when the shape changes.

## Loans (`engine/loans/amortisation.ts`)

`amortise(params)` prints the schedule a bank prints, to the grosz:

| Rule              | What the engine does                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| equal instalments | the annuity `A = B·r / (1 − (1 + r)^−n)`, rounded half-up; the last instalment takes the rounding difference                       |
| decreasing        | principal `B / remaining months` (rounded) plus the month's interest                                                               |
| interest          | rounded to the grosz each month; `30/360` (rate / 12) or `actual/365` (rate × days / 365, used by most Polish banks for mortgages) |
| first instalment  | one month after the payout, on the same day of the month (end of month when shorter)                                               |
| rate change       | from the given instalment, the instalment is recomputed on the balance and the months left                                         |
| overpayment       | after the month's instalment, capped at the balance; `shorter` keeps the instalment, `lower` keeps the term                        |

`compareOverpaymentModes` runs one overpayment plan in both modes against none and returns the interest
saved by each.

## Projection (`engine/projection/project.ts`)

`project(household, { tax, capitalGainsRate })` runs the plan year by year in decimals. The conventions, shown to the user
next to every result:

- foreign amounts are converted at the rate known on the plan's start date, kept for the whole run;
- flows grow once a year (from the second year) by inflation, a fixed rate or not at all; monthly flows
  count their active months; the start year counts from the plan's start month;
- accounts earn their return on the balance at the start of the year (in the start year for its
  remaining months only); the year's net cash flow is added at the end of the year;
- a surplus goes to the main account; a deficit is taken from liquid assets outside IKE/IKZE/PPK in the
  order cash, savings, treasury bonds, bonds, ETFs, stocks, crypto, other; what they cannot cover is a
  **shortfall** (the year is reported and the gap shows as debt);
- loans follow their exact schedules; real net worth is deflated by the assumed inflation.

- an expense with a target account is a contribution: it leaves the budget and lands in that account
  (IKE, IKZE, a savings account); the projection reports it as `saved`;
- interest on taxable cash, savings and bond accounts pays `capitalGainsRate` (Belka in Poland).

The `tax` hook receives the year's gross incomes by flow (with their active months and contributions)
and returns the tax total, what is withheld from pay (PPK) and deposits into accounts. The plugins
(none, Polish, generic flat rate) and the Polish rules are described in [taxes.md](taxes.md).

## Scenarios (`engine/model/scenario.ts`)

A path stores only what differs from the baseline ([ADR 0007](adr/0007-scenarios-as-overlays.md)):
items added or replaced by id, ids removed, assumption overrides. `applyScenario` builds the household
the path sees (references to removed accounts are cleared); `scenarioUpsert`, `scenarioRemove` and
`scenarioRevert` edit a path; `comparePaths` gives the net worth difference after 5, 10 and 20 years,
at the end of the plan, and every year the lead changes (`crossings`). The sample household has three
paths: overpaying the mortgage, investing 3 000 more a month, and the 12 % lump sum with a sabbatical.

## Monte Carlo (`engine/montecarlo/`)

[ADR 0008](adr/0008-monte-carlo-model.md). `simInput` turns a path and its projection into numbers;
`simulate(input, {seed, model, from, to})` runs a slice of paths into a `Float64Array` (net worth by
year) and the year money ran out; `summarize` joins slices into P10/P25/P50/P75/P90 by year, the worst
path, the share of paths whose money lasts, the chance of reaching the first goal in its year and the
median year money runs out. `stressCases` builds the four stress tests; `verdict` maps a share of
holding paths to safe, caution or at risk. Volatilities and correlations are in `defaults.ts`.

`safeWithdrawalRate(input, {seed, model, paths, inflation})` (`withdrawal.ts`) mixes the plan's accounts by
their start balances (real estate left out), draws the same correlated yearly returns, and halves the interval
to the highest first-year withdrawal (raised with inflation every year, taken at each year's end) that lasts
30 years in 90 % of the markets, rounded down to 0.01 %. Tested: zero volatility gives the annuity rate, a zero
real return gives 1/30, more volatility or more confidence gives a lower rate, one seed repeats exactly.

Tests: normal and t draws have the expected moments, the correlation factorises, zero volatility
reproduces the projection, slices give identical results in any order, percentiles are ordered,
a plan that overspends fails, 10 000 paths × 50 years with fat tails run in under 3 s on one thread.

## Import and export (`engine/io/`)

`planToJson`/`planFromJson` (the backup format, errors with a reason), `encryptPlan`/`decryptPlan`
(Argon2id + AES-GCM, not exported from `engine/index.ts` so hash-wasm loads only when used),
`shareFragment`/`planFromFragment` (deflate + base64url) and the statement readers
(`statementFromCsv`, `statementFromOfx`, `summarizeStatement`, `categorize`). See
[import-export.md](import-export.md) and [ADR 0009](adr/0009-backups-and-share-links.md).

## Tests

`pnpm test:engine` (watch) or `pnpm test`. Each module has worked examples whose numbers come from
outside the code (the textbook annuity instalments 1995.91 for 300 000 at 7 % over 30 years and 1199.10
for 200 000 at 6 %, a decreasing schedule computed by hand) and property tests (fast-check): a schedule
repays exactly the principal for any amount, rate, term, interest method and overpayment; money addition
is associative; allocation adds up.

# Tax rules as plugins per country and year

Status: accepted
Date: 2026-12-15

## Context

Taxes decide most of a household's savings, and the rules change every year. The projection must stay
country-neutral, the Polish rules must be exact to the grosz where the law rounds to the grosz, and
someone outside Poland must still get a useful plan.

## Decision

- The projection takes a `tax` hook: the year's gross incomes by flow in, `{ total, withheld,
deposits }` out, plus a `capitalGainsRate` for interest. It knows nothing about any country.
- A `TaxPlugin` per profile (`none`, `pl`, `generic`) builds that hook from the household.
- Polish numbers live in one `PlRules` object per year, each with its sources; a missing year borrows
  the nearest earlier one and the UI says so.
- Calculations use decimals and the statutory rounding; every rule has a worked example in the tests.

## Consequences

- A new year is a data change with tests; a new country is a new plugin without touching the projection.
- The Taxes page can show the exact rules and sources the numbers came from.
- The plugin sees the whole household (accounts for PPK and IKZE), so it must stay a pure function.

## Alternatives considered

- **One flat effective rate for everyone**: simple, but wrong by thousands of złoty for B2B, PPK and
  IKZE, which are the choices Polish users plan around. Kept as the `generic` profile.
- **Rules in a JSON file loaded at run time**: easier to edit, but the calculations differ by form and
  year in ways data alone does not describe.

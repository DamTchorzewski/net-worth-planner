# Scenarios as overlays on the baseline

Status: accepted
Date: 2026-12-15

## Context

The multiverse compares the plan with up to three forked paths ("overpay the mortgage", "invest more",
"lump sum and a sabbatical"). People keep editing the plan after they fork it: a new salary or a new
loan should reach every path unless a path says otherwise. The compare view must answer within 100 ms
of an interaction.

## Decision

- A path (`Scenario` in `engine/model/household.ts`) stores only what differs from the baseline:
  accounts, liabilities, flows and events added or replaced by id, ids removed, and assumption
  overrides (inflation, the generic tax rate, the tax profile).
- `applyScenario(base, path)` builds the household the path sees; the projection, taxes and every
  other engine function stay unaware of paths.
- Paths live inside the household (at most three, `MAX_SCENARIOS`), so storage, export and the share
  link carry them without a second format. Adding the field with a default keeps format version 1.
- The store memoises projections by the household they ran on: editing one path recomputes only
  that path; a baseline edit recomputes all four (about 90 ms in Node for the sample, after summing
  loan schedules per year once instead of scanning them every year).

## Consequences

- A baseline change reaches every path that does not override the changed item; "Back to baseline"
  removes a path's own version of an item.
- A path that replaced an item the baseline later deletes keeps its own copy (it becomes "only on
  this path").
- Colours, line styles and markers follow the order of the paths; deleting path A moves B into A's
  slot.

## Alternatives considered

- **Full copies of the household per path**: simplest to edit, but every later baseline change would
  have to be repeated in each copy by hand.
- **A JSON Patch per path**: general, but patches by array index break when the baseline's lists
  change order; ids are stable.

# Front end

The look and the building blocks of the WealthLab interface: the design direction, the tokens and the
shell. Tokens live in `src/styles.css`; components in `src/app/shared/ui/`.

## Direction

WealthLab is a lab for futures: one plan that forks into up to four scenarios and thousands of simulated
markets. The interface is quiet and exact (cool paper, ink, tabular figures) so the one loud thing, the
**multiverse** of coloured futures, carries the identity. The logo is that idea: one line forking into
four.

- **Spend boldness once**: the four scenario colours appear wherever futures are compared (charts,
  chips, legend). Everything else is ink on paper with one accent.
- **Numbers are the content**: tabular figures everywhere money is shown; large figures set in the
  display face; every result sits next to its assumptions.
- **No decoration that is not information**: no gradient washes, no identical card grids; panels have a
  border only where they group something.

## Tokens

| Token                               | Light                             | Dark                              | Use                               |
| ----------------------------------- | --------------------------------- | --------------------------------- | --------------------------------- |
| `bg`                                | `#f3f6f3`                         | `#0e191f`                         | page                              |
| `surface`                           | `#ffffff`                         | `#15232b`                         | panels, sidebar                   |
| `surface-2`                         | `#e9eee9`                         | `#1c2d36`                         | hover, table stripes              |
| `line`                              | `#d2dad3`                         | `#2a3d47`                         | dividers                          |
| `line-strong`                       | `#76847a`                         | `#71878f`                         | field borders (3:1)               |
| `ink` / `ink-2`                     | `#15212b` / `#4a5862`             | `#e6eeea` / `#a5b5b2`             | text / secondary text             |
| `accent`                            | `#17695e`                         | `#5fc9b4`                         | primary action, active navigation |
| `positive` / `negative` / `warning` | `#17695e` / `#b3261e` / `#7f5400` | `#5fc9b4` / `#ff8f85` / `#e9b44c` | gains, losses, notices            |
| `s1`–`s4`                           | verdigris, indigo, amber, rose    | lighter tints                     | the four scenarios                |
| `focus`                             | `#1a5fd0`                         | `#8ab4ff`                         | focus ring (2 px)                 |

Type: **Bricolage Grotesque** (display, headings, large figures) and **Public Sans** (text, tables), both
self-hosted variable fonts from `@fontsource-variable` (Latin and Latin Extended for Polish). The scale is
a major third (1.25) from 16 px.

## Shell

- Wide screens: a sticky sidebar (logo, navigation, theme and language), content up to 80 rem wide.
- Small screens: a top bar and the same navigation in a modal `<dialog>` (focus moves in, Escape closes,
  focus returns to the button).
- A skip link, one `<h1>` per page (`wl-page-header`), a footer with the local-only note and the
  not-advice disclaimer on every page.
- Theme: system, light or dark, stored in `localStorage` and applied before the first paint by
  `public/theme-init.js` (an external file, so the CSP needs no inline script).

## Building blocks

- **Fields** (`shared/ui/fields.ts`): `wl-text-field` and `wl-select-field` give every input a visible
  `<label>`, a hint and an error linked with `aria-describedby`, and `aria-invalid` once the person tried
  to save. A failed save announces "2 fields need your attention" (`role="alert"`) and moves focus to the
  first wrong field. Amounts are text inputs with `inputmode="decimal"` read by `parseAmount()`, so
  `1 234,56` is typed the Polish way and stored as the decimal string `1234.56` (never a float).
- **Dialogs** (`wl-dialog`): the native `<dialog>` with `showModal()`. Asset and liability forms open in
  one; a deletion asks in `wl-confirm-host` (one per app, driven by the `Confirm` service).
- **Tables**: `.wl-table` with `scope` on header cells, figures right-aligned in tabular numbers, wrapped
  in a horizontally scrolling panel on phones. The table is `position: relative`, so its visually hidden
  labels cannot widen the page.
- **Charts** (`wl-chart`): ECharts with the SVG renderer, loaded on the first chart (a dynamic import
  through `provideEchartsCore`, never in the first-load bundle). Colours come from the tokens through
  `ChartTheme` and follow the theme; animation is off. Every chart has `role="img"` with a sentence that
  states what it shows, and the same numbers in a table under "Show the numbers as a table".
- **Status messages** that follow an action (saved, rates fetched) sit in a `role="status"` region next
  to the control.

## Pages (M2, M3)

| Page      | What it does                                                                                                                                                                                                                              |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview  | the sample banner, net worth today, in 10 and 20 years (nominal and in today's money), the savings rate of the first full year, the projection chart with the first goal, the year-by-year table, the assumptions                         |
| Net worth | assets and liabilities (add, edit, delete in dialogs), allocation by kind, history snapshots, exchange rates (typed in or fetched from NBP after the opt-in)                                                                              |
| Loans     | the chosen loan today, the overpayment simulator (monthly, yearly or once; shorter term vs lower instalment against no overpayment; save to the plan), the schedule by year                                                               |
| Settings  | plan name, currency, inflation, length, start, the account that receives the surplus; the NBP opt-in; sample, empty plan, delete all data; version                                                                                        |
| Cash flow | the year's money as a Sankey (incomes and events in; taxes, expense categories, loans, savings and the surplus out) with the same numbers in a table; incomes, expenses (with a target account for savings) and one-off events in dialogs |
| Taxes     | the tax profile (none, Polish, generic rate), each person's year line by line with the effective rate, the rules of the year with their sources, a banner when the year's rules are borrowed                                              |

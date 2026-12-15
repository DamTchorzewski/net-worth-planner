# Front end

The look and the building blocks of the WealthLab interface: the design direction, the tokens and the
shell. Tokens live in `src/styles.css`; components in `src/app/shared/ui/`.

## Direction

The full direction is [DESIGN.md](../DESIGN.md): a dark, precise "financial observatory" in which up to
four life paths glow as light on one timeline ("Deep Space Ink": ink navy with an indigo-violet
signature). The light theme is of equal quality, not an afterthought.

- **Spend boldness once**: the four scenario colours (each with its own line style and marker shape) are
  reserved for scenarios; glow belongs to the selected scenario and the one primary action of a screen
  (`.wl-button-hero`). Panels are calm surfaces with a 1 px border.
- **Numbers are the content**: Inter with tabular figures everywhere money is shown, right-aligned;
  every result sits next to its assumptions.
- **Colour is never the only signal**: scenarios also differ by line style and marker, verdicts carry an
  icon and a word, charts have a table alternative.

## Tokens

OKLCH custom properties in `src/styles.css` (the hex sources are in DESIGN.md and in
`src/app/shared/charts/chart-theme.ts`, because ECharts does not parse OKLCH). Contrast was computed for
every pair and is proved again by axe in both themes:

| Token                               | Light                                   | Dark                                    | Use                                              | Contrast (on surface) |
| ----------------------------------- | --------------------------------------- | --------------------------------------- | ------------------------------------------------ | --------------------- |
| `bg` / `surface` / `surface-2`      | `#F6F7FB` / `#FFFFFF` / `#EEF1F8`       | `#0A0F1C` / `#111829` / `#172036`       | page, panels, raised                             |                       |
| `line` / `line-strong`              | `#D9DEEA` / `#7A849C`                   | `#24304A` / `oklch(54% …)`              | hairlines, field edges                           | field edges 3.7 / 3.5 |
| `ink` / `ink-2`                     | `#0E1424` / `#4E5A75`                   | `#E7ECF7` / `#9AA6C0`                   | text / secondary text                            | 18.4, 6.9 / 15.0, 7.2 |
| `accent`                            | `#5B4BEA`                               | `#A99FFF`                               | links, active marks                              | 5.8 / 7.7             |
| `accent-fill` + white text          | `#5B4BEA`                               | `#6656F0`                               | buttons                                          | 5.8 / 5.1             |
| `positive` / `warning` / `negative` | `#047857` / `#B45309` / `#B91C1C`       | `#34D399` / `#FBBF24` / `#F87171`       | safe, caution, at risk                           | ≥ 5.0 / ≥ 6.4         |
| `s1`–`s4`                           | `#1F5FD6` `#9A2FCC` `#4D7A12` `#C2412F` | `#4C8DFF` `#D16BFF` `#A6E35A` `#FF7A6B` | baseline, paths A–C (solid, dash, dot, dash-dot) | ≥ 5.1 / ≥ 5.5         |
| `focus`                             | `#5B4BEA`                               | `#7C6CFF`                               | focus ring (2 px)                                | 5.8 / 4.6             |

Type: **Inter** (UI and figures, `cv11`, tabular numbers) and **JetBrains Mono** (`.wl-mono`, raw values
only), self-hosted variable fonts, Latin and Latin Extended only (Polish). Scale 12 / 13 / 14 / 16 / 20 /
24 / 32 / 40 px; radius 8 (controls), 14 (panels), pills; motion 150–250 ms on
`cubic-bezier(.2, .8, .2, 1)`, off under `prefers-reduced-motion`.

## Shell

- Wide screens: a sticky sidebar (logo, navigation, theme and language), content up to 80 rem wide.
- Small screens: a top bar and the same navigation in a modal `<dialog>` (focus moves in, Escape closes,
  focus returns to the button).
- A skip link, one `<h1>` per page (`wl-page-header`), a footer with the local-only note and the
  not-advice disclaimer on every page.
- Theme: system, light or dark, stored in `localStorage` and applied before the first paint by
  an inline script in `src/index.html`, allowed by its SHA-256 hash in the CSP (the build checks the hash).

## Simulation

`core/simulation/monte-carlo.ts` is a pool of module workers (`monte-carlo.worker.ts`, 3 kB: it
imports only the simulator). `Simulation` re-runs a quick simulation of the highlighted path 400 ms
after the plan settles and keeps the last full run of the stress test page; results are shown only
while they still describe the path as it is.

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
  through `provideEchartsCore`, never in the first-load bundle). Colours come from `ChartTheme` and
  follow the theme; scenario series use `SCENARIO_DASH` and `SCENARIO_SYMBOL`; the main series glows in
  the dark theme; milestones are pins with a tooltip; animation is off.
- **Scenario switcher** (`.wl-switcher`), **path cards** (`.wl-path-card`), **chips** (`.wl-chip`) and the
  **progress ring** (`wl-ring`, SVG in the signature gradient with an `aria-label` sentence).
- **Plan summary**: the KPI row above every page (net worth, first goal, plan), loaded with `@defer` so
  the engine and storage stay out of the first-load bundle. Every chart has `role="img"` with a sentence that
  states what it shows, and the same numbers in a table under "Show the numbers as a table".
- **Status messages** that follow an action (saved, rates fetched) sit in a `role="status"` region next
  to the control.

## Pages (M2–M6)

| Page            | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Overview        | the sample banner, the scenario switcher, the P10–P90 band of a quick Monte Carlo run behind the projection, the chance of success ring, stress verdicts with icon and word, the projection with milestone pins and the goal line, the right rail (chance of success, goal progress, net worth today and in 10 and 20 years, savings rate, median and P10 at the end, the stress test action), the year's Sankey and the baseline path card, the assumptions |
| Net worth       | assets and liabilities (add, edit, delete in dialogs), allocation by kind, history snapshots, exchange rates (typed in or fetched from NBP after the opt-in)                                                                                                                                                                                                                                                                                                 |
| Loans           | the chosen loan today, the overpayment simulator (monthly, yearly or once; shorter term vs lower instalment against no overpayment; save to the plan), the schedule by year                                                                                                                                                                                                                                                                                  |
| Settings        | plan name, currency, inflation, length, start, the account that receives the surplus; the NBP opt-in; sample, empty plan, delete all data; version                                                                                                                                                                                                                                                                                                           |
| Cash flow       | the year's money as a Sankey (incomes and events in; taxes, expense categories, loans, savings and the surplus out) with the same numbers in a table; incomes, expenses (with a target account for savings) and one-off events in dialogs                                                                                                                                                                                                                    |
| Taxes           | the tax profile (none, Polish, generic rate), each person's year line by line with the effective rate, the rules of the year with their sources, a banner when the year's rules are borrowed                                                                                                                                                                                                                                                                 |
| Scenarios       | the switcher, every path's net worth on one chart (the highlighted path in front, the others receding, each with its line style), the differences after 5, 10 and 20 years with the years the lead changes, one card per path, and the editor of a path: name, note, inflation, incomes and expenses, one-off events and loan overpayments, each marked as baseline, changed, only on this path or removed, with "Back to baseline"                          |
| Stress test     | run settings (path, 1 000 to 10 000 paths, normal or fat-tailed returns, seed), the share of paths whose money lasts, the goal chance, median and P10 at the end, a fan chart (P10–P90, P25–P75, median, the plan, the worst path) with a table, four stress tests with verdicts, the assumptions and volatilities, not financial advice                                                                                                                     |
| Import & export | back up to JSON and the projection to CSV, an encrypted backup with a password, opening a plan file (with a preview and a confirmation), a share link, and a bank statement turned into monthly incomes and expenses                                                                                                                                                                                                                                         |

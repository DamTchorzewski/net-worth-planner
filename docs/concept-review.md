# Concept review: the second pass

The app (`develop` after the first redesign, PR #18) compared with the two concept images on 2026-12-17: the desktop
overview and the three phone screens (Multiverse, Monte Carlo, Cash flow, with a bottom tab bar Multiverse / Monte
Carlo / Cash flow / Paths). The concepts' sample figures, currency and years are invented; WealthLab keeps its own
sample household (Anna & Piotr, PLN) and only takes the layout, the parts and the behaviour.

## Phone

The phone layout so far was the desktop layout stacked: a top bar with a menu button, the KPI row, the page title and
lead, then every desktop panel one under the other. The concept has its own phone screens.

| Concept                                                                                                                 | App before this pass                                   | Done in this pass                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Bottom tab bar: Multiverse, Monte Carlo, Cash flow, Paths; the active tab marked in its colour                          | hamburger menu only                                    | yes: tab bar on screens below 1024 px; the other pages stay in the menu                                      |
| Multiverse: brand with the subtitle, two KPI tiles (net worth, target)                                                  | one KPI line under the top bar on every page           | yes: tiles on the overview, the KPI line only from 1024 px                                                   |
| Path chips in one row that scrolls sideways, "[Selected]" over the chosen one                                           | the desktop switcher as a 2 x 2 grid                   | yes                                                                                                          |
| The projection chart with milestone pins and a year tooltip                                                             | the same chart, then every desktop panel below it      | yes: the overview shows tiles, chips and the chart; the Monte Carlo and cash flow panels moved to their tabs |
| Monte Carlo: the success ring as the hero, "real-time" note beside it                                                   | run settings first, results below                      | yes: results first, settings after                                                                           |
| A three-column strip: median, worst 10 %, safe withdrawal rate                                                          | median and worst 10 % as rows; no safe withdrawal rate | yes (safe withdrawal rate is new, see below)                                                                 |
| Stress test matrices as rows with a verdict pill "Safe (78% odds)"                                                      | cards with a verdict and a separate percentage         | yes                                                                                                          |
| A large gradient run button with a second line (Web Worker, parallel)                                                   | "Run 10,000 simulations" at the end of the form        | yes                                                                                                          |
| Cash flow: the year's flows as a Sankey, income to taxes, fixed costs and savings, savings on to ETF, real estate, cash | Sankey that ends at "saved" and "surplus"              | yes: savings now split by the kind of account they go to                                                     |
| Swipeable scenario summary cards with dots                                                                              | none on the phone                                      | yes                                                                                                          |
| Smaller page titles with a one-line subtitle                                                                            | 32 px titles and an 20 px lead                         | yes                                                                                                          |

## Desktop

| Concept                                                                                                            | App before this pass                                                                                                   | Done in this pass                                                                                               |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Top bar: net worth, target, "Active simulation: Multiverse Matrix (4 parallel life paths)"                         | net worth, goal, plan name                                                                                             | yes: the plan KPI also says how many paths run in parallel                                                      |
| Chart header: "Export Options" menu                                                                                | none                                                                                                                   | yes: download the chart (SVG) and the numbers of every path (CSV)                                               |
| Chart header: a second options menu ("Week Options" in the image)                                                  | none                                                                                                                   | yes, as "View": nominal or today's money, the P10–P90 range on or off                                           |
| Monte Carlo panel: ring, median, worst 10 %, safe withdrawal rate, stress matrices, run button                     | ring, goal, seven rows (incl. net worth in 10 and 20 years, savings rate), stress list, a link to the stress test page | yes: the concept's rows; the 10/20-year values and the savings rate moved under the chart                       |
| "Run 1,000 Monte Carlo Simulations (Web Worker)" runs in place (concept gap from 2026-12-16)                       | a link to the stress test page                                                                                         | yes: the button runs the full simulation with the stress test page's settings and shows the result in the panel |
| Stress verdicts as "Safe (78% odds)"                                                                               | verdict and percentage apart                                                                                           | yes                                                                                                             |
| Cash flow & milestones: Income → Taxes / Fixed expenses / Savings, then the allocation to ETF / Real estate / Cash | budget → categories, saved, surplus                                                                                    | yes (the same Sankey as on the phone)                                                                           |
| Path cards with a milestone chip each                                                                              | a chip only on the selected card when no comparison                                                                    | yes: every card shows its first milestone and its difference to the baseline                                    |

## Third pass (2026-12-18)

The second pass kept the app's own frame (a sidebar on wide screens) and its own chart. The third pass follows the
concepts screen by screen; every screen was checked side by side with them at 1024, 1280 and 1440 px and at 390 px.

| Concept                                                                                                  | After the second pass                                  | Done in this pass                                                                                                               |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| No sidebar: one top bar with the logo, "WealthLab" and its subtitle, then the three KPIs with thin rules | a sidebar with every page, the theme and the language  | yes: one top bar; every page, the theme and the language are in a menu at its right, which names the current page               |
| No page title on the overview: the path switch sits right under the top bar                              | "Overview" and its lead above                          | yes: the title stays for screen readers only                                                                                    |
| "[Path A]" over the path's name, in the path's colour                                                    | a coloured dot and "Path A" in the text colour         | yes, on wide screens and phones                                                                                                 |
| A line per path, each with its own soft, glowing P10–P90 band                                            | the selected path's band only, the others thinner      | yes: every path gets a small Monte Carlo run of its own (1,000 paths, in the workers, after the ring's run)                     |
| The legend as a box inside the plot, top left                                                            | a row above the chart                                  | yes                                                                                                                             |
| A gridline and a label per year, a lit year column and a card listing every path at that year            | a tooltip on hover                                     | yes: the card shows at the goal year until someone points at another year                                                       |
| Milestone pins with labels ("Buy house (2027)")                                                          | pins named in a tooltip                                | yes: the plan's own events and the goal year                                                                                    |
| Paths visibly apart                                                                                      | 40 years of compound growth squeeze them into one line | the chart opens on the next 25 years; View offers 15, 25 or the whole plan                                                      |
| Monte Carlo panel: ring with a short note, label–value rows, bordered stress rows, a full-width button   | the same parts with the long sentences under the ring  | yes: the goal sentence and the withdrawal note moved into info buttons; verdicts as coloured words on wide screens              |
| "Cashflow stream & milestones": two small flows (income, allocation) and four coloured path cards        | the year's full Sankey and large path cards            | yes: income to taxes, expenses, loans and savings; today's assets by kind; compact cards with the first milestone               |
| Phone Monte Carlo and cash flow tabs with their own titles, no app header                                | the page titles of the wide screens, the brand on top  | yes: "Monte Carlo stress-testing", "Cashflow stream & scenarios"; the brand only on the overview, the menu button in the corner |
| Coloured flow nodes: taxes red, costs violet, savings green, then each kind of account                   | grey costs, green savings                              | yes, on the phone and on the wide screens                                                                                       |
| A compact year picker, compact swipeable cards                                                           | a labelled select, wide cards                          | yes                                                                                                                             |
| A thin bar in the active tab's colour                                                                    | a short bar                                            | yes, wider                                                                                                                      |

Between 1024 and 1279 px the Monte Carlo panel sits under the chart (its four parts two by two): beside a chart that
narrow, the year card would cover the pins.

## Not built, on purpose

- The concept's numbers, USD, the years 2024–2055 and the path names: invented sample data.
- "Week Options": no weekly data exists in a yearly plan; the menu became "View".
- "Fixed expenses": the plan does not split costs into fixed and variable, so the flow says "Expenses".
- The status bar, the notch and the home indicator in the phone image: they belong to the phone, not the app.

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

## Not built, on purpose

- A confidence band around every path at once: the Monte Carlo run covers the selected path (one band); four
  simultaneous runs would quadruple the work on every edit for a picture the selected path already gives.
- The concept's numbers, USD, the years 2024–2055 and the path names: invented sample data.
- "Week Options": no weekly data exists in a yearly plan; the menu became "View".
- The status bar, the notch and the home indicator in the phone image: they belong to the phone, not the app.

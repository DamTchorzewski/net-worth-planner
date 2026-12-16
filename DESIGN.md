# WealthLab design

The visual direction of WealthLab, written on 2026-12-15 from the owner's concept (`.scratch/design/concept.jpg`, local
only). The concept is the target: a dark, precise "financial observatory" in which four life paths glow as light on one
timeline. Build every screen in that spirit, not only the dashboard. `PRODUCT.md`-level copy rules: plain language, no
jargon without an explanation next to it, the not-financial-advice note near every result.

## What to take from the concept

- **Scenario light**: each scenario is a coloured line with a soft confidence band (P10–P90) behind it; the selected one
  is thicker with a stronger glow and its area, the others keep their full colour with a lighter glow. Milestone pins on the line ("Buy house 2027", "Switch to B2B 2028").
- **Scenario switcher** as a segmented control whose border carries the four scenario colours as one gradient. On the
  overview it is centred and larger: each path has a kicker (Selected / Baseline / Path A–C) with its colour dot over
  its name; on a phone the four paths sit in a 2 x 2 grid.
- **Header KPIs** in a quiet row: net worth, FIRE target, active simulation; on wide screens a small label over a larger
  figure.
- **Right rail for Monte Carlo**: a ring with the success probability, three key numbers, stress tests as rows with a
  verdict (Safe / Caution / At risk), one primary action.
- **Bottom band**: Sankey of income → taxes / fixed costs / savings, allocation flow, one card per scenario.

## What not to copy

- Invented text and impossible values in the image ("Week Options", "$1.00k" on the axis, "$826"): every label and
  number is real and formatted by `Intl` (PLN by default, EN/PL).
- Neon everywhere: glow is reserved for the selected scenario and the primary action; panels are calm surfaces.
- Colour as the only signal: scenarios also differ by line style (solid, dash, dot, dash-dot) and marker shape; verdicts
  carry an icon and a word.

## Palette: "Deep Space Ink"

Unique to WealthLab: ink navy with a violet-indigo signature. Tokens live as CSS custom properties in OKLCH (convert the
hex below and check every pair with a contrast checker: text ≥ 4.5:1, large text and UI parts ≥ 3:1, in both themes).

| Token                | Dark                | Light     | Use                                       |
| -------------------- | ------------------- | --------- | ----------------------------------------- |
| `--bg`               | `#0A0F1C`           | `#F6F7FB` | page                                      |
| `--surface`          | `#111829`           | `#FFFFFF` | panels                                    |
| `--surface-raised`   | `#172036`           | `#EEF1F8` | popovers, tooltips, selected row          |
| `--border`           | `#24304A`           | `#D9DEEA` | 1 px hairlines                            |
| `--text`             | `#E7ECF7`           | `#0E1424` | body                                      |
| `--text-muted`       | `#9AA6C0`           | `#4E5A75` | labels, axes                              |
| `--primary`          | `#7C6CFF`           | `#5B4BEA` | primary action, focus ring                |
| `--primary-gradient` | `#4F7CFF → #A35BFF` | same      | the one hero action, the probability ring |
| `--success`          | `#34D399`           | `#047857` | Safe                                      |
| `--warning`          | `#FBBF24`           | `#B45309` | Caution                                   |
| `--danger`           | `#F87171`           | `#B91C1C` | At risk, liabilities                      |

Scenario series (CVD-tested together, fixed order; never reuse them for anything else):

| Series   | Dark      | Light     | Line style |
| -------- | --------- | --------- | ---------- |
| Baseline | `#4C8DFF` | `#1F5FD6` | solid      |
| Path A   | `#D16BFF` | `#9A2FCC` | dash       |
| Path B   | `#A6E35A` | `#4D7A12` | dot        |
| Path C   | `#FF7A6B` | `#C2412F` | dash-dot   |

## Type, space, shape

- **Inter** (UI, `font-feature-settings: "tnum", "cv11"`) and **JetBrains Mono** only for raw values in tables; self-hosted
  subsets (`standards/performance.md`). All money in tabular figures, right-aligned.
- Scale: 12 / 13 / 14 / 16 / 20 / 24 / 32 / 40; 4 px grid; radius 8 (controls) / 14 (panels) / 999 (pills).
- Elevation by surface tone and a 1 px border, not by heavy shadows; one soft glow token for the selected scenario.
- Motion: 150–250 ms, `cubic-bezier(.2,.8,.2,1)`; chart lines draw in once on first load; everything respects
  `prefers-reduced-motion`.

## Libraries

Angular (zoneless, signals) + **Spartan UI** (helm/brain, shadcn-style, on Angular CDK) + **Tailwind CSS 4** with the
tokens above as theme variables; **Apache ECharts** via ngx-echarts (custom theme from these tokens: line + band series,
Sankey, gauge for the ring); **Lucide** icons (plain `lucide` data drawn by one `svg[wlIcon]` directive); Angular CDK for overlays, virtual scroll and a11y; native
CSS view transitions between routes. Every chart has a table alternative and an `aria-label` summary.

## Screens to bring to this level

Dashboard (concept), Net worth, Cash flow (Sankey + table), Loans (schedule + overpayment comparison), Scenarios
(Multiverse editor: fork, events on the timeline), Simulation (Monte Carlo + stress tests), Taxes, Import/Export,
Settings; empty states with an illustration in the same style; light theme of equal quality.

## Implementation notes

- Spartan UI: [ADR 0005](docs/adr/0005-native-elements-and-cdk-for-ui.md) keeps native elements plus the Angular CDK
  for now; Spartan `brain` comes in for a primitive the platform lacks (combobox, date picker). The look above is built
  on the project's own Tailwind tokens either way.
- The ring is an SVG component (`wl-ring`), not an ECharts gauge, so the overview does not wait for ECharts to show it.
- Tokens, contrast figures and building blocks: [docs/frontend.md](docs/frontend.md).

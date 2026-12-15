# Changelog

All notable changes to WealthLab. The format follows [Keep a Changelog](https://keepachangelog.com) and the
project uses [Semantic Versioning](https://semver.org).
## [1.0.0] - 2026-12-16

### Features

- **shell:** Add the app shell with tokens, themes and Polish and English
- **engine:** Add exact Money, currencies, dated FX rates and date helpers
- **engine:** Add loan schedules with rate changes and overpayments
- **engine:** Add the household model with a Zod schema
- **engine:** Add the deterministic yearly projection
- **engine:** Add net worth on a date, the sample household and migrations
- **storage:** Keep the plan in IndexedDB behind a SignalStore
- **ui:** Add fields, dialogs, tables, formatters and lazy charts
- **net-worth:** Add the overview, net worth, loans and settings pages
- **engine:** Add Polish 2026 taxes, a generic rate and savings contributions
- **cashflow:** Add the cash flow and taxes pages
- **ui:** Add the Deep Space Ink tokens, Inter and the chart theme
- **overview:** Restyle the shell and the overview after the concept
- **engine:** Fork the plan into paths that store only their differences
- **scenarios:** Add the multiverse page and path-aware overview
- **engine:** Seeded Monte Carlo with stress tests
- **simulation:** Stress test page and Monte Carlo on the overview
- **engine:** Plan files, encrypted backups, share links and bank statements
- **data:** The import and export page
- **engine:** Anonymised plans and a sample net-worth history
- **app:** Installable offline app, anonymised sharing and launch polish
- **app:** Prerender every page at build time and hydrate it

### Fixes

- **loans:** Keep a shorter-term overpayment within the planned term
- **health:** Recognise a prerendered page as the app

### Performance

- **engine:** Sum loan schedules by year once per projection
- **i18n:** Load only the messages of the language in use
- **app:** Smaller schema chunk and no long task on the first render
- **app:** Start the app after the first paint
- **engine:** Stress tests in a worker, shared loan schedules and taxes
- **app:** Prerender the sample banner and project only the paths a page shows

### Documentation

- Add the roadmap to v1.0.0
- Add the README, community files, ADR 0001-0005 and project docs
- Describe the engine rules and update the status
- Describe the M2 pages, the NBP request and the status
- Describe the tax plugins, the Polish rules and the M3 pages
- Add DESIGN.md with the Deep Space Ink direction
- Describe the design system, contrast figures and the new overview
- Describe paths as overlays and the scenarios page
- Describe the Monte Carlo model and the stress test
- Describe import, export, encryption and share links
- Prerendering, Lighthouse results and the launch status
- Mobile Lighthouse results per page


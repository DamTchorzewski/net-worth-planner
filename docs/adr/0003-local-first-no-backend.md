# Local-first: no back end, no account, no telemetry

Status: accepted
Date: 2026-12-14

## Context

Personal finances are among the most sensitive data a person has. Competitors (ProjectionLab, Monarch)
store them in their cloud. WealthLab's promise is that the plan never leaves the browser, and the
promise must be checkable (standards: open-source.md, Privacy).

## Decision

- No server code, no accounts, no analytics, no crash reporting. The app is static files on Firebase
  Hosting; state lives in IndexedDB (Dexie) in the user's browser.
- The CSP allows `connect-src 'self' https://api.nbp.pl` only. The NBP exchange-rate API is called only
  after the user turns it on in Settings, and sends nothing but the currency code and date.
- Backups are files the user downloads (optionally encrypted); sharing uses the URL fragment (`#`), which
  browsers never send to a server.
- The e2e suite records every request and fails on any to another origin.

## Consequences

- No sync between devices; the encrypted export is the way to move a plan.
- Losing the browser data loses the plan: Settings reminds about backups.
- Bugs reach us only through issues; nothing is reported automatically.

## Alternatives considered

- **Optional cloud sync**: a server to run, secure and pay for; against the product's point.
- **Opt-in error tracking**: possible later, documented in docs/privacy.md and off in the demo.

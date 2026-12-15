# Privacy

What WealthLab does with your data: nothing outside your browser. This page lists every exception, so
the promise can be checked ([ADR 0003](adr/0003-local-first-no-backend.md)).

## What is stored, and where

| Data                                                                    | Where                       | Leaves the browser |
| ----------------------------------------------------------------------- | --------------------------- | ------------------ |
| your plan (accounts, flows, scenarios)                                  | IndexedDB of this site      | never              |
| theme choice                                                            | `localStorage` (`wl-theme`) | never              |
| NBP rates allowed (Settings)                                            | `localStorage` (`wl-nbp`)   | never              |
| own plan or the sample (hides the sample banner before the page paints) | `localStorage` (`wl-plan`)  | never              |
| the app's own files, for offline use                                    | the service worker's cache  | never              |

There are no cookies, no accounts, no analytics, no error reporting and no fonts or scripts from other
servers.

## Network requests

| Request                              | When                                                                           | What is sent                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| the app's own files                  | every visit                                                                    | nothing about you beyond a normal page request to Firebase Hosting                                   |
| `api.nbp.pl` (NBP table A mid rates) | only when you turned it on in Settings **and** press "Fetch today's NBP rates" | the currency code in the address (`/rates/a/usd/`); no cookies, no referrer, nothing about your plan |

The Content-Security-Policy blocks any other destination, and the end-to-end tests fail if the app
requests another origin.

## Files and links

Import & export reads files in the browser and saves files as downloads; bank statements are
summarised and dropped, not stored. An encrypted backup can only be opened with its password. A share
link holds the plan after `#`, which browsers never send to a server, but anyone who has the link can
read the plan ([import-export.md](import-export.md)). The end-to-end tests check that exporting,
importing, sharing and reading a statement send no request.

Settings → **Delete all data** removes the plan from IndexedDB and resets the NBP preference.

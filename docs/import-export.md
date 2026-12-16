# Import and export

Everything on the Import & export page runs in the browser; files are read with the File API and
written with a download. Nothing is uploaded ([privacy.md](privacy.md)).

## Plan files

| File                                       | What it holds                                                     |
| ------------------------------------------ | ----------------------------------------------------------------- |
| `wealthlab-plan-YYYY-MM-DD.json`           | the whole plan, readable JSON                                     |
| `wealthlab-plan-YYYY-MM-DD-encrypted.json` | the same, AES-256-GCM, key from your password with Argon2id       |
| `wealthlab-projection-YYYY-MM-DD.csv`      | the yearly projection of the baseline (amounts with two decimals) |

Opening a plan file shows its name, people, accounts, loans, flows, paths and net worth, then
replaces the plan in this browser after a confirmation. Errors name the cause: not JSON, not a
WealthLab plan, from a newer WealthLab, damaged (with the field), wrong password.

The format and the cryptography are in [ADR 0009](adr/0009-backups-and-share-links.md).

## Share links

`/data#plan=…` carries the plan (without the net worth history) compressed in the fragment, which
browsers do not send to the server. Whoever opens it sees what is in it and can replace their plan
or keep their own.

## Bank statements

CSV (PKO BP, mBank, ING, Santander, Pekao, Millennium, Revolut or automatic) and OFX/QFX. A preset
picks the text encoding (Windows-1250 for the banks that still use it) and the delimiter; the columns
are found by their header names (Polish and English aliases in `engine/io/statement.ts`), in any row
of the first 40, so preambles and footers are skipped. When no header matches, the person picks the
date, amount and description columns. Amounts like `-1 234,56 PLN`, `1.234,56` and `-1,234.56` and
dates like `03.11.2026` or `2026-11-03 12:33` are understood.

The statement becomes averages per month: money in, and spending by category guessed from shop and
company names. Chosen rows are added to the plan as monthly incomes and expenses that follow
inflation; the transactions themselves are not stored.

Bank exports change without notice and real statements cannot be committed, so the fixtures in
`engine/io/fixtures/` are made up in the shape of each format. A statement that does not parse is a
bug worth reporting with its header row (no transactions needed).

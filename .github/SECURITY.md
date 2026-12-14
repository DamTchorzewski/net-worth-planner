# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 1.x     | yes       |
| < 1.0   | no        |

## Reporting a vulnerability

Please do not open a public issue. Report it through **Private vulnerability reporting**: the Security
tab of this repository → _Report a vulnerability_.

You get an answer within 7 days. A confirmed issue is fixed in a patch release and credited in the
release notes, unless you prefer otherwise.

WealthLab runs entirely in the browser and has no server or accounts. Reports that matter most: data
leaving the browser, a weakness in the encrypted export (AES-GCM with an Argon2id key) or the share link,
script injection through an imported file.

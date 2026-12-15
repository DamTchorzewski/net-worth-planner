# Encrypted backups and share links without a server

Status: accepted
Date: 2026-12-15

## Context

WealthLab has no back end ([ADR 0003](0003-local-first-no-backend.md)), so a plan lives in one
browser. People need to move it, keep a backup they can store in a cloud drive without exposing their
finances, and show it to a partner or an adviser.

## Decision

- **Backup**: a JSON file `{format: "wealthlab-plan", version, exportedAt, household}`. Import runs
  it through the household migration and schema, so old files keep opening and damaged ones are
  refused with a reason.
- **Encrypted backup**: the same JSON encrypted with AES-256-GCM (WebCrypto), the key derived from a
  password with Argon2id (hash-wasm, WebAssembly; 64 MiB, 3 passes, 1 lane per RFC 9106), a random
  16-byte salt and 12-byte nonce per file. The parameters travel in the file so they can rise later.
  At least 10 characters; there is no recovery. The 30 kB module loads only when someone encrypts or
  decrypts.
- **Share link**: the plan without its net worth history, deflated (`CompressionStream`) and
  base64url-encoded after `#plan=`. The fragment is not sent with HTTP requests, so the host never
  receives it. Opening a link shows what is in it and replaces the plan only after a confirmation;
  the fragment is then removed from the address.

## Consequences

- Anyone with a share link can read the plan; the page says so. A password-protected link could
  reuse the encrypted format later.
- The sample household fits in a link of about 3 000 characters; very large plans make long links.
- Content-Security-Policy keeps `'wasm-unsafe-eval'` (already allowed) for Argon2id.

## Alternatives considered

- **PBKDF2 in WebCrypto**: no dependency, but cheap to attack with GPUs at any iteration count a phone
  can afford; Argon2id is memory-hard.
- **A short link through a server**: shorter, but the plan would leave the browser.

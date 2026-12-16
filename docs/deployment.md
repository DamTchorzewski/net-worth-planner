# Deployment

How WealthLab is built, released and hosted. Standards: `reops/standards/workflows.md`,
`firebase-hosting.md`, `open-source.md`.

## Hosting

The live demo is `https://wealthlab.damreboot.pl` on Firebase Hosting (Spark plan). It serves
`dist/wealthlab/browser` with the headers in `firebase.json`: CSP (`connect-src 'self'` plus the opt-in
NBP API), `nosniff`, referrer policy, framing, `Permissions-Policy`, COOP; HTML `no-cache`, hashed bundles
cached for a year; every page is a prerendered file (`en/loans/index.html`), any other path is rewritten to
`index.csr.html`, the app without prerendered content.

## Workflows

| File          | Triggers                           | Does                                                                      |
| ------------- | ---------------------------------- | ------------------------------------------------------------------------- |
| `ci.yml`      | pull request, manual, called       | format → lint → typecheck → unit → audit → e2e                            |
| `deploy.yml`  | push to `main` / `develop`, manual | CI (e2e on `main` only) → build (artifact) → on `main`: upload + `health` |
| `weekly.yml`  | Monday 06:00 UTC, manual           | `health` of the live demo; a failure opens a `weekly-failure` issue       |
| `release.yml` | tag `v*`, manual                   | CI → build → zip + `SHA256SUMS.txt` → GitHub Release with git-cliff notes |

## Variables

| Name                             | Kind     | Where                                  | Required         | Empty means                      |
| -------------------------------- | -------- | -------------------------------------- | ---------------- | -------------------------------- |
| `FIREBASE_PROJECT`               | variable | environment `production`, `.env.local` | yes for a deploy | the script stops with the name   |
| `GCP_SERVICE_ACCOUNT`            | variable | environment `production`               | for CI deploy    | the auth step fails visibly      |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | variable | environment `production`               | for CI deploy    | the auth step fails visibly      |
| `SITE_URL`                       | variable | environment `production`               | no               | `https://wealthlab.damreboot.pl` |

CI signs in without a key: Workload Identity Federation (`google-github-actions/auth`, `id-token: write`
on the upload job only) gives firebase-tools short-lived credentials through `GOOGLE_APPLICATION_CREDENTIALS`.
None of the values is a secret. The app itself reads no variable at run time. The names are in `.env.example`.

## Commands

```bash
pnpm deploy:firebase [<project>] [--skip-build]   # build, deploy, health check
pnpm health [https://site]                         # read-only check of the live demo
```

## Releasing

1. Every work PR for the release is merged into `develop`; CI is green.
2. On a working branch: bump `version` in `package.json`, `pnpm changelog`, commit
   `chore(release): v1.2.0`, work PR into `develop`.
3. Release PR `develop` → `main` (merge commit), then `git switch main && git pull`,
   `git tag -a v1.2.0 -m "v1.2.0" && git push origin v1.2.0`; `release.yml` publishes the release,
   `deploy.yml` has already deployed `main`.
4. Fast-forward `develop` to `main`.

## Rollback

Firebase console → Hosting → release history → roll back (instant, no rebuild). Then fix forward with a
`git revert` on a working branch.

## First deploy (owner)

1. Firebase console → Add project (Analytics off) → Hosting → Get started.
2. Add custom domain `wealthlab.damreboot.pl`; add the DNS records at the DNS host of `damreboot.pl`.
3. Keyless sign-in for GitHub (the organisation blocks service account keys): run
   `reops/.scratch/firebase-keyless-setup.sh` once in Cloud Shell; it creates the `github-deploy` account with
   **Firebase Hosting Admin** and the `github` pool with an OIDC provider limited to this repository.
4. GitHub → Settings → Environments → `production`: variables `FIREBASE_PROJECT`, `GCP_SERVICE_ACCOUNT`,
   `GCP_WORKLOAD_IDENTITY_PROVIDER`, `SITE_URL`.
5. First deploy by hand: `pnpm deploy:firebase <project-id>`.

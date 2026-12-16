# Repository

The GitHub side of WealthLab: what the repository says about itself and the settings the owner sets by
hand. The repository is **private** until the `v1.0.0` launch checklist in
[status.md](status.md#launch-checklist) is done. Standards: `reops/standards/github-settings.md`,
`open-source.md` (GitHub settings), `git.md` (Protecting `main` and `develop`).

## About

| Field       | Value                                                                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Description | Privacy-first financial simulator & net worth planner. Compare parallel life scenarios and run Monte Carlo stress tests locally.                                 |
| Website     | https://wealthlab.damreboot.pl                                                                                                                                   |
| Topics      | `angular`, `typescript`, `personal-finance`, `monte-carlo`, `fire`, `financial-planning`, `local-first`, `pwa`, `echarts`, `web-workers`, `signals`, `net-worth` |
| Shown       | Releases on, Packages off (no image), Deployments off                                                                                                            |

```bash
gh repo edit DamTchorzewski/net-worth-planner \
  --description "Privacy-first financial simulator & net worth planner. Compare parallel life scenarios and run Monte Carlo stress tests locally." \
  --homepage "https://wealthlab.damreboot.pl" \
  --add-topic angular,typescript,personal-finance,monte-carlo,fire,financial-planning,local-first,pwa,echarts,web-workers,signals,net-worth
```

## Owner checklist

Done by the owner in the GitHub settings; an assistant does not change them.

**Now (private)**

- [x] Settings → General: default branch `main`; Features: Issues on, Wiki off, Projects off,
      Discussions off until the launch.
- [x] Settings → General → Pull Requests: allow **Merge commits** and **Rebase merging**, squash off;
      **Automatically delete head branches: off**.
- [x] Settings → Rules → Rulesets: `Protect history`, `Protect main`, `Protect develop` (solo profile from
      `github-settings.md`). Required checks on pull requests: `Format, lint, types, unit tests, audit`
      and `End-to-end (desktop + mobile, WCAG 2.2 AA, CSP, no foreign requests)`.
- [x] Settings → Actions → General: workflow permissions **Read repository contents**. Fork pull request
      approval waits for the switch to public (GitHub refuses it on a private repository).
- [x] Settings → Environments → `production`: deployment branches **Selected branches: `main`**; variables
      `FIREBASE_PROJECT`, `GCP_SERVICE_ACCOUNT`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `SITE_URL` (keyless, see
      [deployment.md](deployment.md)).
- [x] Settings → Code security: Dependabot alerts and security updates on. Secret scanning with
      **push protection** waits for the switch to public (not available on a private repository).
- [x] Labels (once): `gh label create` for `bug`, `enhancement`, `documentation`, `good first issue`,
      `help wanted`, `question`, `breaking`, `blocker`.

Applied by the owner on 2026-12-15 (pull request creation for collaborators only, Wiki, Projects and
Discussions off, Issues on, merge commit text from the PR title and body).

**At the switch to public**

- [ ] Secret scanning with **push protection**; fork pull requests from outside collaborators **require
      approval** (both refused while private).

- [ ] Settings → General → Social preview: upload `docs/images/social-preview.png` (1280 × 640).
- [ ] Features: **Discussions on** (Announcements, Q&A, Ideas, Show and tell).
- [ ] Code security: **Private vulnerability reporting** on, **CodeQL default setup** on.
- [ ] Rulesets: pull request creation policy _All users_; first-time contributors need approval to run
      workflows.
- [ ] `gitleaks detect` over the whole history is clean (clean on 2026-12-16, 89 commits; run again).
- [ ] Settings → General → Danger Zone → **Change visibility → Public**.
- [ ] Add WealthLab to the `DamTchorzewski` profile README.

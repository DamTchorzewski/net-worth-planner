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

- [ ] Settings → General: default branch `main`; Features: Issues on, Wiki off, Projects off,
      Discussions off until the launch.
- [ ] Settings → General → Pull Requests: allow **Merge commits** and **Rebase merging**, squash off;
      **Automatically delete head branches: off**.
- [ ] Settings → Rules → Rulesets: `Protect history`, `Protect main`, `Protect develop` (solo profile from
      `github-settings.md`). Required checks on pull requests: `Format, lint, types, unit tests, audit`
      and `End-to-end (desktop + mobile, WCAG 2.2 AA, CSP, no foreign requests)`.
- [ ] Settings → Actions → General: workflow permissions **Read repository contents**; fork pull requests
      from outside collaborators **require approval**.
- [ ] Settings → Environments → `production`: deployment branches **Selected branches: `main`**; secret
      `FIREBASE_SERVICE_ACCOUNT`, variable `FIREBASE_PROJECT` (see [deployment.md](deployment.md)).
- [ ] Settings → Secrets and variables → Actions → Variables: `SITE_URL` = `https://wealthlab.damreboot.pl`
      (optional; the workflows default to it).
- [ ] Settings → Code security: Dependabot alerts and security updates on, secret scanning with
      **push protection**.
- [ ] Labels (once): `gh label create` for `bug`, `enhancement`, `documentation`, `good first issue`,
      `help wanted`, `question`, `breaking`, `blocker`.

**At the launch (`v1.0.0`)**

- [ ] Settings → General → Social preview: upload `docs/images/social-preview.png` (1280 × 640).
- [ ] Features: **Discussions on** (Announcements, Q&A, Ideas, Show and tell).
- [ ] Code security: **Private vulnerability reporting** on, **CodeQL default setup** on.
- [ ] Rulesets: pull request creation policy _All users_; first-time contributors need approval to run
      workflows.
- [ ] `gitleaks detect` over the whole history is clean.
- [ ] Settings → General → Danger Zone → **Change visibility → Public**.
- [ ] Add WealthLab to the `DamTchorzewski` profile README.

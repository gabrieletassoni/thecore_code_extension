# Security scanning

> Moved verbatim from `CLAUDE.md` on 2026-11-11 (CodeQL, secret scanning, Dependabot). `CLAUDE.md` points here; keep this file accurate whenever the behaviour it describes changes.

## Security scanning

In the workflows, blocking:

- **`npm audit`**, development tools included, since they build and publish the extension: in `ci.yml` on
  pull requests, pushes to `release/3` and every night, and in `main.yml` before a release. An advisory of
  any severity turns the run red. Fix it with `npm update <package>`, a newer direct dependency, or, when
  the fixed version is outside a parent's range, an entry in `package.json`'s `overrides` (then run the
  tests and `npm run package`). Remove an override once `npm audit` is clean without it.
- `package-lock.json` is the only lockfile: a second one (`yarn.lock`) goes stale, and Dependabot reports
  every advisory twice.

Configured in the GitHub repository settings, not in files:

- **CodeQL** default setup (JavaScript/TypeScript, the Actions workflows): on every
  push to `release/3`, on pull requests and weekly. Findings: Security → Code scanning.
- **Secret scanning with push protection**: a push containing a recognised secret is rejected. It
  blocks the push. If it fires on a real secret, remove it from the commit and
  rotate the secret; never bypass it.
- **Dependabot alerts and security updates** on `package-lock.json`: a vulnerable npm dependency
  raises an alert and Dependabot opens a pull request with the fixed version. There is no
  `dependabot.yml`, so no routine version-bump pull requests.
- CodeQL findings and Dependabot alerts don't block a release by themselves: GitHub notifies the owner.
  When one needs work, open a GitHub issue (see Agent skills in `CLAUDE.md`).

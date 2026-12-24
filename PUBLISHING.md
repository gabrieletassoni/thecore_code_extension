# Publishing the extension

A release goes to three places, all from `.github/workflows/main.yml` and all with the same packaged `.vsix`:

| Where | How |
|---|---|
| GitHub Release (with the `.vsix`) | automatic |
| [Open VSX](https://open-vsx.org/extension/gabrieletassoni/thecore) | automatic, trusted publishing (`ovsx publish --trusted-publishing`) |
| [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=gabrieletassoni.thecore) | automatic, trusted publishing (`vsce publish --oidc`); a failure leaves the run green with a warning, then upload by hand |

No token is stored anywhere: the workflow proves its identity to each registry with its GitHub OIDC token (`id-token: write`) and gets a credential that lasts minutes.

## One-time setup (done)

Both registries trust the workflow **by its file name, `main.yml`, with no environment**. Renaming the workflow, or giving its job an environment, makes both refuse it until it is registered again.

- **Open VSX**: [open-vsx.org](https://open-vsx.org) → *Settings → Trusted Publishers*, for the extension `gabrieletassoni.thecore`: owner `gabrieletassoni`, repository `thecore_code_extension`, workflow `main.yml`. An unregistered workflow fails the Open VSX step, and the run turns red.
- **VS Code Marketplace**: [marketplace.visualstudio.com/manage](https://marketplace.visualstudio.com/manage) → publisher `gabrieletassoni` → *Trusted Publishing* → policy "Release workflow" with the same values.

## How to release

1. In `CHANGELOG.md`, rename the top `## [Unreleased]` heading, and only that one, to the new version (`## [3.12.0]`), then commit it. Don't use a replace-all: `npm test` fails if a version heading appears twice (`test/changelog.test.js`).
2. From a terminal, on `release/3` and in sync with `origin`, run one of:

   ```bash
   npm run release:patch   # x.y.Z → x.y.(Z+1)  — bug fixes
   npm run release:minor   # x.Y.z → x.(Y+1).0  — new features
   npm run release:major   # X.y.z → (X+1).0.0  — breaking changes
   ```

   Each runs `npm version <level>`, which updates `package.json` and `package-lock.json`, commits, and creates the tag. Then it runs `git push --follow-tags`. The tag has no `v` prefix (`3.12.0`), because `.npmrc` sets `tag-version-prefix=` and the workflow only triggers on `[0-9]+.[0-9]+.[0-9]+`. A `v3.12.0` tag would not trigger it.
3. The workflow runs `npm audit` and the tests, packages the `.vsix` once, creates the GitHub Release with it, publishes it to Open VSX and then to the Marketplace. Check that the run is green. Open VSX can take a few minutes to show the new version.
4. If the run shows the warning **Not on the VS Code Marketplace**, download the `.vsix` from the GitHub release and upload it on [marketplace.visualstudio.com/manage](https://marketplace.visualstudio.com/manage) (*Update* on the extension). The Marketplace rejects a version it already has, so this works once per version.

The workflow can also be started by hand (*Actions → Publish GitHub Release → Run workflow*) with a `version` input. It uses that as the release tag, so the tag must already exist and match `package.json`.

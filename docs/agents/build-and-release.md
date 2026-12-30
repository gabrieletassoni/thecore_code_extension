# Build and release

> Moved verbatim from `CLAUDE.md` on 2026-11-11 (build scripts, release process, tags, secrets, dependencies, VSIX packaging). `CLAUDE.md` points here; keep this file accurate whenever the behaviour it describes changes.

## Build

```bash
npm run build    # esbuild with sourcemaps → out/main.js
npm run watch    # esbuild in watch mode
npm run package  # vsce package → .vsix
```

## Release Process

Releases are tag-driven via `.github/workflows/main.yml`. The version lives in exactly one place — `package.json`. `PUBLISHING.md` is the step-by-step guide.

### Releasing (use the terminal, not VS Code Source Control)

```bash
npm run release:patch   # x.y.Z → x.y.(Z+1)  — bug fixes
npm run release:minor   # x.Y.z → x.(Y+1).0  — new features
npm run release:major   # X.y.z → (X+1).0.0  — breaking changes
```

Rename `CHANGELOG.md`'s top `## [Unreleased]` heading (only that one, never a replace-all) to the new version and commit it first; `test/changelog.test.js` fails on a repeated version heading. Each command runs `npm version <level>` (updates `package.json` and `package-lock.json`, commits as `chore(release): X.Y.Z` via `.npmrc`'s `message`, creates the tag) then `git push --follow-tags`. GitHub Actions then: runs `npm audit` and the tests → packages the `.vsix` once → creates the GitHub Release with it → publishes the same file to Open VSX (`ovsx publish --trusted-publishing`) → publishes it to the VS Code Marketplace (`vsce publish --oidc --packagePath`). `test/releaseWorkflow.test.js` holds that order, the permissions and the absence of stored tokens.

A re-run publishes the file already released: `.github/scripts/release-vsix find` downloads the `.vsix` attached to the GitHub Release and sets `VSIX`, which skips the audit, the tests and the packaging; `release-vsix release` creates the release or completes it (never replacing an attached file); both registries get `--skip-duplicate`. With no released file, it packages only the tag's own code. Recovery steps: `PUBLISHING.md`, "When a release fails halfway".

### Why no `v` prefix on tags

`.npmrc` sets `tag-version-prefix=` (empty). Tags are `3.1.6` to match the CI trigger pattern `[0-9]+.[0-9]+.[0-9]+`.

### Credentials: none stored

The job has `id-token: write` (the workflow grants nothing else by default) and both registries exchange its GitHub OIDC token for a credential that lasts minutes. Open VSX and the Marketplace trust the workflow by file name, `main.yml`, with no environment: renaming the file or adding an environment needs a new registration (`PUBLISHING.md`). Open VSX requires trusted publishing (no token fallback) and `vsce --oidc` never falls back to a token, so a registry that refuses the workflow turns the run red. The repository holds no `OVSX_PAT`/`VSCE_PAT` and no npm script publishes from a terminal.

## Dependencies

No runtime dependencies: `out/main.js` bundles only this repo's code.

| Package | Type | Purpose |
|---|---|---|
| `mocha` | dev | Test runner |
| `sinon` | dev | Stubs/mocks in tests |
| `esbuild` | dev | Fast bundler |
| `eslint` | dev | Linting (`npm run lint`, clean: `ecmaVersion: "latest"`, `out/` ignored, unused `_`-prefixed args allowed) |
| `prettier` | dev | Formatting |
| `@vscode/vsce` | dev | Packaging, and Marketplace publishing (`--oidc`, 4.x) |
| `ovsx` | dev | Open VSX publishing (`--trusted-publishing`, 1.5+) |
| `js-yaml` | dev | Reads the release workflow in `test/releaseWorkflow.test.js` |

## VSIX Packaging

`.vscodeignore` controls what ends up in the distributed `.vsix`. The following are explicitly excluded because they are development/AI tooling with no value to extension users — and some (`.agents/`, `.claude/`, `PUBLISHING.md`, `CLAUDE.md`) can trigger `vsce`'s secret scanner:

- `.agents/**`, `.claude/**` — AI skill files
- `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `PUBLISHING.md` — dev/AI documentation
- `docs/**` — internal ADRs
- `.mocharc.yml`, `.vscode-test.mjs`, `jsconfig.json`, `.npmrc` — dev tooling config
- `test/**`, `tests/**`, `src/**`, `node_modules/**`, `.github/**` — source/test/CI artifacts
- `.devcontainer/**` — this repo's own dev container

What is intentionally included: `out/main.js`, `commands/`, `libs/`, `assets/`, `package.json`, `README.md`, `LICENSE.md`, `CHANGELOG.md`.

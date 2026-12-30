# Testing

> `CLAUDE.md` points here; keep this file accurate whenever the behaviour it describes changes.

## Testing

**Rule: Always add or update tests when adding or modifying any function.**

**Rule: When a test fails, fix the bug in the codebase — never modify the test to silence a failure. The only valid reason to change a test is if the test itself is provably wrong (e.g., it tests the wrong behaviour or has a logic error), and even then, document why in the commit message.**

**Framework:** Mocha + Sinon

**Run tests** (mocha 12: Node 20.19+ or 22.12+; CI runs Node 24, the devcontainer's `lts` Node 26 works too — mocha 10 did not start on Node 26, #49; `engines.node` `>=20` is the extension's runtime floor, running the tests needs 20.19+):
```bash
npm test          # Mocha unit tests (no VS Code process needed)
npm run lint      # ESLint
npm run test:vscode  # Full VS Code integration tests
```

**Key test infrastructure:**

- `test/setup.js` — Mocha `require` file; installs a hook so `require('vscode')` returns the mock
- `test/vscode.mock.js` — minimal stub of the VS Code API
- `test/helpers/makeWorkspace.js` — `makeWorkspace({ apps, atoms })` creates a Workspace in a temporary folder and opens it in the mock (`cleanup()` undoes it); `makeCtx(folder?)` is a real `ExecutionContext` with `exec`/`execAllowNonZero` stubbed; `answerInputs(...)` and `answerPicks(...)` answer the prompts in order

**Command tests** drive `perform(ctx)` on a Workspace on disk and check what the user gets: the exact command and folder passed to `ctx.exec`, the choices offered, the error shown. Stub only the shell and the VS Code prompts, never `fs` or the libraries.

**Repository checks** read real repo files. `test/extension.test.js`: `package.json` declares exactly the registered commands, `templates/`, Setup Devcontainer and Release App don't come back. `test/changelog.test.js` fails when a `CHANGELOG.md` version heading repeats or an `[Unreleased]` heading is not the single top one (the release step renames only the top one, #48). `test/releaseWorkflow.test.js` reads `main.yml`: one `.vsix` packaged once and handed to the GitHub release, Open VSX and the Marketplace in that order, Open VSX with trusted publishing required, the Marketplace last and able to fail the run, `id-token: write` the only extra permission, no secret but `GITHUB_TOKEN`, no npm script that publishes, no unpinned third-party action, and a re-run that neither packages again nor stops at a registry that has the version. `test/releaseVsix.test.js` runs `.github/scripts/release-vsix` with a `gh` stand-in on the `PATH` (needs `bash` and `jq`).

**Mocha config (`.mocharc.yml`):**
```yaml
require:
  - test/setup.js
spec: "test/**/*.test.js"
timeout: 10000
```

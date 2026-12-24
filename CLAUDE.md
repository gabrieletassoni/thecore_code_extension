# CLAUDE.md — Thecore VS Code Extension

VS Code extension (publisher `gabrieletassoni`, name `thecore`): a thin front end over a [Thecore 3](https://github.com/gabrieletassoni/thecore) Workspace. Create App/ATOM run `thecore-workspace` (thecore_devcontainer); the model, migration, action and check commands run `thecore_generators` in an app or ATOM picked. No templates, setup logic or devcontainer command here: new behaviour goes in those tools. Version lives only in `package.json`. Entry point `extension.js`; bundle `out/main.js` (esbuild, never edit it). VS Code `^1.85.0`, Node `>=20`.

> **⚠️ MANDATORY — read [AGENTS.md](AGENTS.md) before writing any code.**
> When implementing a new feature or changing the codebase, AGENTS.md requires running the
> `/grill-with-docs` → `/to-spec` → `/to-tickets` → `/tdd` skill sequence **before** any code is written.
> This file (CLAUDE.md) covers structure and conventions only; the mandatory workflow lives in AGENTS.md.

## Where things are

```
extension.js     registers all 8 commands, one ExecutionContext per invocation
commands/        one file per command, each exports perform(ctx)
libs/            executionContext, commandRunner, workspaceContext (Workspace layout), generatorTarget,
                 generatorCommand, createCommand, thecoreGeneratorsGuard, check (pure), os (execShell)
test/            Mocha suite: setup.js, vscode.mock.js, helpers/makeWorkspace.js, libs/
docs/adr/  docs/agents/  GLOSSARY.md  PUBLISHING.md  CHANGELOG.md
```

## Read before working on…

| Topic | File |
| --- | --- |
| Full annotated directory tree | `docs/agents/directory-structure.md` |
| Any command: table, what it runs, target and host app picks, Gemfile guard, `checkPractices` | `docs/agents/commands.md` |
| `libs/*.js` APIs | `docs/agents/key-libraries.md` |
| Command skeleton, naming, logging emoji, error handling | `docs/agents/conventions.md` |
| Tests: framework, `makeWorkspace`, `makeCtx`, Mocha config | `docs/agents/testing.md` |
| Build, releasing, tags, secrets, dependencies, VSIX packaging | `docs/agents/build-and-release.md` |
| Security scanning (CodeQL, secret scanning, Dependabot) | `docs/agents/security-scanning.md` |
| Issues (GitHub), triage labels, glossary/ADR layout | `docs/agents/issue-tracker.md`, `triage-labels.md`, `domain.md` |

## Rules most tasks need

- Commands: everything after `ctx.show()` in one `try/catch` (nothing awaits `perform`); inputs via `runner.input()`/`runner.pick()`, never `vscode.window.showInputBox` directly; null means dismissed, stop silently. Register new commands in `extension.js` and `package.json` (`contributes.commands`/`menus`).
- Never read `vscode.workspace.workspaceFolders` in a command: use `chooseTarget()` or `libs/workspaceContext.js`. Main-app actions live in `config/*_actions`, never `lib/` (`docs/adr/0001-main-app-actions-live-in-config.md`).
- Shelled `rails g` calls always pass `--non-interactive`, plus `--atom=<name>` for an ATOM, and run in a host app's root. Restrict every value put in a shell command with a pattern.
- User-visible messages go through `ctx.log` (emoji prefixes `🔍 ✅ ❌ ⚠️ ⌛ 📝`), `ctx.succeed` and `ctx.fail`, never `console.log`.
- `ctx.exec` rejects on non-zero exit; only `checkPractices.js` uses `ctx.execAllowNonZero`.
- Naming: command files `camelCase`; model names `PascalCase` (`isPascalCase()`).

## Testing

**Rule: Always add or update tests when adding or modifying any function.**

**Rule: When a test fails, fix the bug in the codebase — never modify the test to silence a failure. The only valid reason to change a test is if the test itself is provably wrong (e.g., it tests the wrong behaviour or has a logic error), and even then, document why in the commit message.**

```bash
npm test             # Mocha unit tests (no VS Code process needed)
npm run lint         # ESLint
npm run test:vscode  # Full VS Code integration tests
npm run build        # esbuild → out/main.js
```

CI (`.github/workflows/ci.yml`: pull requests, pushes to `release/3`, nightly) blocks on `npm audit`, lint, tests and packaging. npm only: never commit a `yarn.lock` (`docs/agents/security-scanning.md`).

Command tests run on a Workspace on disk (`test/helpers/makeWorkspace.js`) with only the shell and the prompts stubbed.

## Releasing

`npm run release:patch|minor|major` from the terminal, never VS Code Source Control, never a manual tag; rename `CHANGELOG.md`'s top `## [Unreleased]` (only that one) first. Tags carry no `v` prefix. The tag's workflow (`main.yml`, keep the name: both registries trust it by file name) publishes the one `.vsix` to the GitHub release, Open VSX and the Marketplace through trusted publishing; no token is stored anywhere, never add one (`PUBLISHING.md`). Don't remove the dev/AI entries (including `docs/**`) from `.vscodeignore`.

## Known Quirks

- The `fmt` script in `package.json` targets `src/**/*.ts` (no-op for this project's JS files).

Secret scanning push protection is the only check that blocks anything: if it fires on a real secret, remove it from the commit and rotate the secret; never bypass it.

## Agent skills

### Issue tracker

Tasks, issues, bugs, tickets and specs for this repository live **only** in its GitHub Issues
(`gabrieletassoni/thecore_code_extension`), handled with the `gh` CLI. See `docs/agents/issue-tracker.md`.

**Mandatory rule.** Whenever a skill or development work creates, reads, updates, comments on,
assigns, blocks or closes a task, issue, bug, ticket or spec (for example /to-tickets, /to-spec,
/triage, /wayfinder, /implement, /diagnosing-bugs, /code-review, closing a piece of work, a bug found
during a session), do it in this repository's GitHub Issues following `docs/agents/issue-tracker.md`.
Never use private tracker, `.scratch/` or local Markdown files as a tracker: private tracker is only for the repositories
on Bancolini's GitLab. `#123` means a GitHub issue number of this repository. If `gh` doesn't work,
stop and say so instead of falling back to another tracker.

### Triage labels

The five canonical triage roles map to GitHub labels with the same name (`needs-triage`,
`needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily when the first
term or decision is resolved. See `docs/agents/domain.md`.

### Skills

Matt Pocock's skills come from the `mattpocock-skills` Claude Code plugin installed on the
developer's **host** (`claude plugins install mattpocock-skills`, official marketplace), never
vendored here: no `.agents/skills/`, `.claude/commands/` or `skills-lock.json`. Its `ask-matt` skill
maps how the skills connect.

Keep `CLAUDE.md` or the `docs/agents/` file it points to accurate whenever the behaviour it describes changes.

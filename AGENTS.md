# AGENTS.md — Thecore VS Code Extension

This file provides guidance for AI agents working in this repository.

## Mandatory Workflow for Features and Codebase Changes

**IMPORTANT**: When asked to implement a new feature or make changes to the codebase, do NOT write code directly. Instead, run the following skills in sequence:

1. `/grill-with-docs` — Gather requirements and clarify ambiguities by asking questions informed by documentation
2. `/to-spec` — Convert the gathered requirements into a Product Requirements Document
3. `/to-tickets` — Break the PRD down into discrete, actionable issues
4. `/tdd` — Implement each issue using Test-Driven Development

Only after completing this sequence should any code be written.

## General Context

See [CLAUDE.md](CLAUDE.md) for full project overview, directory structure, and conventions; topic detail lives in the `docs/agents/` files its "Read before working on…" table points to.

## Key Architecture Facts for Agents

These are the non-obvious structural decisions that affect how to implement features or fixes.

### ExecutionContext is the Primary Injection Seam

Every command receives a single `ExecutionContext` object (`ctx`, `libs/executionContext.js`): the clicked folder (`ctx.folder`), the output channel (`ctx.log`, `ctx.show`, `ctx.succeed`, `ctx.fail`) and the shell (`ctx.exec`). The other modules are in `docs/agents/key-libraries.md`.

### A Thin Front End

A command asks for its inputs and runs `thecore-workspace` or `thecore_generators`. Templates, file placement, git, CI, forge and devcontainer logic belong to those tools, never to this repository.

### Pure Library — No outputChannel Parameters

`libs/check.js` functions are pure predicates: they return values and take **no `outputChannel` parameter**.

### Test Strategy — Stub Only the Shell and the Prompts

Command tests call `perform(ctx)` on a Workspace on disk (`test/helpers/makeWorkspace.js`) and check the exact command and folder passed to `ctx.exec`, the choices offered and the error shown. Do **not** use `proxyquire` or stub `fs`.

**Rule: When a test fails, fix the bug in the codebase — never modify the test to silence a failure. The only valid reason to change a test is if the test itself is provably wrong (e.g., it tests the wrong behaviour or has a logic error), and even then, document why in the commit message.**

### checkPractices — Diagnostic Audit Command

`checkPractices.js` is the only command that produces VS Code diagnostics rather than generating files — and, since thecore_code_extension#38, a thin wrapper over `rails thecore:check_practices` like the five generator commands are over their own `rails g`/`rails generate` invocations. It performs **no** filesystem scanning, marker checking, or template comparison itself. Key patterns:

- Shells out to `bundle install && rails thecore:check_practices -- --json[ --atom=<name>]` via `ctx.execAllowNonZero` (not `ctx.exec` — the rake task exits non-zero whenever an error-severity violation remains (warnings alone exit 0 since thecore_generators 3.21.0), which is its normal reporting convention, not a failure; see `libs/os.js`'s `execShellAllowNonZero` doc comment).
- Parses the JSON payload out of the captured stdout (`extractJson`, scanning backward for the last line that both parses and has the expected `violations` array shape — a real invocation prints Rails/RailsAdmin boot noise to stdout before the payload).
- Creates a `vscode.languages.createDiagnosticCollection('thecore-practices')` and populates it with `vscode.Diagnostic` objects built from each violation's `file`/`line`/`message`/`severity` (mapped from the JSON's `"error"`/`"warning"` strings to `vscode.DiagnosticSeverity`).
- Each violation's `fixable` field (a plain boolean, not an executable fix object) drives the same Yes/No QuickPick ("Fix N of M?") as before. On "Yes", the extension re-invokes with `--fix` appended and re-renders diagnostics from whatever the rake task reports as still remaining — there is no client-side fix-application logic, and no confirmation on the `--fix` side beyond that one QuickPick.

### Adding a New Command

1. Create `commands/<newCommand>.js` exporting `perform(ctx)`, built on `libs/generatorCommand.js` or `libs/createCommand.js` when it fits, else on the skeleton in `docs/agents/conventions.md`
2. Register it in `extension.js`'s `COMMANDS` table
3. Declare it in `package.json` under `contributes.commands` and `contributes.menus`
4. Add its tests on `makeWorkspace()`/`makeCtx()`

### VSIX Packaging — Dev Files Are Excluded

`.vscodeignore` excludes all AI/dev files from the distributed VSIX (`.agents/`, `.claude/`, `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `PUBLISHING.md`, `docs/`, `.mocharc.yml`, `.vscode-test.mjs`, `jsconfig.json`, `.npmrc`). This prevents `vsce`'s secret scanner from false-positiving on documentation that references PAT token names. Do not remove these entries from `.vscodeignore`.

### Releasing

Use the npm release scripts — never create git tags manually:

```bash
npm run release:patch   # 3.1.x → 3.1.(x+1)
npm run release:minor   # 3.x.y → 3.(x+1).0
npm run release:major   # x.y.z → (x+1).0.0
```

Each script runs `npm version`, commits, tags, and pushes. GitHub Actions then runs tests, packages the extension, creates a GitHub Release and publishes the same `.vsix` to Open VSX and the Marketplace through trusted publishing (`PUBLISHING.md`).

## Security scanning and agent skills

See `docs/agents/security-scanning.md` and the "Agent skills" section of `CLAUDE.md`. Issues live in this repository's GitHub Issues (`docs/agents/issue-tracker.md`), and the skills come from the `mattpocock-skills` plugin on the host, never vendored here.

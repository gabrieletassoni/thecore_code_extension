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

Every command receives a single `ExecutionContext` object (`ctx`) instead of a raw folder. `ExecutionContext` (defined in `libs/executionContext.js`) owns:

- `ctx.workspace` — a `WorkspaceContext` (see below), or `null` if no workspace is open
- `ctx.check` — a `CheckContext` with predicate methods that return `{ ok, value?, message? }`
- `ctx.write` — a `WriteContext` with file-writing methods that also log to the output channel
- `ctx.log(msg)` / `ctx.show()` — output channel helpers
- `ctx.exec(cmd, cwd)` — async shell execution
- `ctx.mkdir(dir)` — recursive mkdir

**In tests, never create a real `ExecutionContext`.** Use `makeCtx()` from `test/helpers/makeCtx.js`, which returns a plain object with sinon stubs for all `ctx.check.*` and `ctx.write.*` methods. This gives you complete control over every check result without touching the filesystem or VS Code API.

### Pure Libraries — No outputChannel Parameters

`libs/check.js` and `libs/configs.js` are pure utility modules:

- `check.js` functions are pure predicates/lookups — they return values (`true`/`false`/object/`false`) and take **no `outputChannel` parameter**.
- `configs.js` functions are pure file I/O — they read/write files and take **no `outputChannel` parameter**.

Logging happens exclusively in `CheckContext` and `WriteContext` (inside `executionContext.js`), which wrap these pure functions and call `ctx.log()` around them. Never add `outputChannel` params back to `check.js` or `configs.js`.

### WorkspaceContext — Discriminated Union

`libs/workspaceContext.js` exports a `from(folder)` factory that returns:

- `ATOMContext` — when the clicked folder is anywhere inside an ATOM's tree (at or below `vendor/submodules/<atom>/`); resolves to the owning ATOM's root. Provides `atomDir`, `atomName`, and all path methods (`migrationDir()`, `memberActionsDir()`, etc.)
- `AppContext` — for all other folders, and for invocations without a folder (Command Palette) when a workspace is open. Provides the same path methods rooted at the workspace root, except `memberActionsDir()`/`rootActionsDir()`/`collectionActionsDir()` which point to `config/` instead of `lib/` (see `docs/adr/0001-main-app-actions-live-in-config.md`).
- `null` — only when no folder was provided **and** no workspace is open.

Commands check `ctx.workspace.type()` (`'atom'` or `'app'`) to branch behavior. Never access `vscode.workspace.workspaceFolders` directly in a command — use `ctx.check.workspaceExists()` and `ctx.workspace.*`.

### CommandRunner — Guard Checks and Input Collection

`libs/commandRunner.js` provides a fluent imperative builder for the two most common command patterns:

```js
const runner = new CommandRunner(ctx);
const showErr = msg => vscode.window.showErrorMessage(msg);

// Guard check: calls showErr and returns false on failure
if (!runner.check(ctx.check.workspaceExists(), showErr)) return;

// User input: returns null on cancel or empty non-optional input
const name = await runner.input({ prompt: '...', validate: v => ... });
if (!name) return;
```

Never call `vscode.window.showInputBox` directly in a command — always use `runner.input()`. Never write `if (!result.ok) { showError; return; }` manually — use `runner.check()`.

### Test Strategy — Stub at the ExecutionContext Seam

Command tests are pure unit tests. They:

1. Import `perform` from the command file directly (`require('../commands/addModel').perform`)
2. Build a stub context with `makeCtx()` from `test/helpers/makeCtx.js`
3. Override specific stubs to exercise failure paths: `ctx.check.isDir.returns({ ok: false, message: '...' })`
4. Stub `vscode.window.showInputBox` for user input flows (CommandRunner delegates to it)

Do **not** use `proxyquire` for command tests. Do **not** stub `fs` or `vscode.window.createOutputChannel` in command tests — that complexity belongs in `executionContext.test.js`.

**Rule: When a test fails, fix the bug in the codebase — never modify the test to silence a failure. The only valid reason to change a test is if the test itself is provably wrong (e.g., it tests the wrong behaviour or has a logic error), and even then, document why in the commit message.**

### checkPractices — Diagnostic Audit Command

`checkPractices.js` is the only command that produces VS Code diagnostics rather than generating files — and, since thecore_code_extension#38, a thin wrapper over `rails thecore:check_practices` like the four generator commands are over their own `rails g`/`rails generate` invocations. It performs **no** filesystem scanning, marker checking, or template comparison itself. Key patterns:

- Shells out to `bundle install && rails thecore:check_practices -- --json[ --atom=<name>]` via `ctx.execAllowNonZero` (not `ctx.exec` — the rake task exits non-zero whenever an error-severity violation remains (warnings alone exit 0 since thecore_generators 3.21.0), which is its normal reporting convention, not a failure; see `libs/os.js`'s `execShellAllowNonZero` doc comment).
- Parses the JSON payload out of the captured stdout (`extractJson`, scanning backward for the last line that both parses and has the expected `violations` array shape — a real invocation prints Rails/RailsAdmin boot noise to stdout before the payload).
- Creates a `vscode.languages.createDiagnosticCollection('thecore-practices')` and populates it with `vscode.Diagnostic` objects built from each violation's `file`/`line`/`message`/`severity` (mapped from the JSON's `"error"`/`"warning"` strings to `vscode.DiagnosticSeverity`).
- Each violation's `fixable` field (a plain boolean, not an executable fix object) drives the same Yes/No QuickPick ("Fix N of M?") as before. On "Yes", the extension re-invokes with `--fix` appended and re-renders diagnostics from whatever the rake task reports as still remaining — there is no client-side fix-application logic, and no confirmation on the `--fix` side beyond that one QuickPick.
- `hasUnreplacedTokens`/`hasSkeletonMarker` (`libs/check.js`) were used only by the pre-delegation detection logic and were removed alongside it (thecore_code_extension#38) — don't reintroduce them for a similar-sounding future need without checking whether the check belongs in Ruby (`Thecore::CheckPractices`) instead. `ctx.workspace.concernsDir(type)` remains — it's still exposed by `ATOMContext`/`AppContext` for other uses, just no longer called from `checkPractices.js`.

### Adding a New Command

1. Create `commands/<newCommand>.js` exporting `async function perform(ctx)`
2. Follow this shell structure:
   ```js
   const runner = new CommandRunner(ctx);
   const showErr = msg => vscode.window.showErrorMessage(msg);
   if (!runner.check(ctx.check.workspaceExists(), showErr)) return;
   try {
       // inputs, logic, ctx.exec(), ctx.write.*
   } catch (error) {
       ctx.log(`❌ ...`); vscode.window.showErrorMessage(`...`);
   }
   ```
3. Register in `extension.js` with `new ExecutionContext('Channel Name', folder)`
4. Declare in `package.json` under `contributes.commands` and `contributes.menus`
5. Add tests in `test/<newCommand>.test.js` using `makeCtx()`

### VSIX Packaging — Dev Files Are Excluded

`.vscodeignore` excludes all AI/dev files from the distributed VSIX (`.agents/`, `.claude/`, `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `PUBLISHING.md`, `docs/`, `.mocharc.yml`, `.vscode-test.mjs`, `jsconfig.json`, `.npmrc`). This prevents `vsce`'s secret scanner from false-positiving on documentation that references PAT token names. Do not remove these entries from `.vscodeignore`.

### Releasing

Use the npm release scripts — never create git tags manually:

```bash
npm run release:patch   # 3.1.x → 3.1.(x+1)
npm run release:minor   # 3.x.y → 3.(x+1).0
npm run release:major   # x.y.z → (x+1).0.0
```

Each script runs `npm version`, commits, tags, and pushes. GitHub Actions then runs tests, packages the extension, and creates a GitHub Release.

## Security scanning and agent skills

See `docs/agents/security-scanning.md` and the "Agent skills" section of `CLAUDE.md`. Issues live in this repository's GitHub Issues (`docs/agents/issue-tracker.md`), and the skills come from the `mattpocock-skills` plugin on the host, never vendored here.

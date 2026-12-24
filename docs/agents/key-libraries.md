# Key libraries

> `CLAUDE.md` points here; keep this file accurate whenever the behaviour it describes changes.

| Module | What it gives |
|---|---|
| `executionContext.js` | `ExecutionContext`, one per invocation: `ctx.folder` (the clicked folder's path or null), `ctx.log`, `ctx.show`, `ctx.succeed(msg)` / `ctx.fail(msg)` (channel and dialog), `ctx.exec(cmd, cwd)`, `ctx.execAllowNonZero(cmd, cwd)` |
| `workspaceContext.js` | the Workspace layout, read only: `openFolders()`, `workspaceRootOf(dir)`, `hostApps(root)`, `targets(folder)` → `Target`s (`kind`, `isAtom`, `atomFlag`, `dir`, `name`, `label`, `workspaceRoot`, `actionFile(kind, name)`) |
| `generatorTarget.js` | `chooseTarget(ctx, runner)` → `{ target, appDir }` or null: Target, host app and `thecore_generators` guard |
| `generatorCommand.js` | `recordCommand('model')`, `actionCommand('root')`: a `perform(ctx)` over one `rails g` generator |
| `createCommand.js` | `createCommand({ command, what, nameHint })`: a `perform(ctx)` over `thecore-workspace <command> --new` |
| `commandRunner.js` | `CommandRunner`: `input({ prompt, placeHolder, validate, optional })`, `pick({ items, placeHolder })`; null when dismissed |
| `thecoreGeneratorsGuard.js` | `ensureThecoreGenerators(ctx, appDir)`, false when the user declined |
| `check.js` | pure predicates: `commandExistence`, `isPascalCase`, `hasGemspec`, `isFile`, `hasThecoreGenerators` |
| `os.js` | `execShell` (rejects on non-zero exit), `execShellAllowNonZero` (only when there is no stdout at all), `reasonOf(error)` |

Values that reach a shell command are restricted by a pattern first (names, columns, `--owner`, ATOM
folder names in `workspaceContext.js`): keep that for any new input.

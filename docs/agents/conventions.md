# Conventions

> Moved verbatim from `CLAUDE.md` on 2026-11-11 (command structure skeleton, naming, logging, error handling). `CLAUDE.md` points here; keep this file accurate whenever the behaviour it describes changes.

## Conventions

### Command Structure

`extension.js` never awaits `perform`, so it must not reject: everything after `ctx.show()` goes in a
`try` (see `libs/createCommand.js`).

```js
async function perform(ctx) {
    ctx.show();
    try {
        const runner = new CommandRunner();
        const name = await runner.input({ prompt: '...', validate: v => ... });
        if (!name) return;                       // dismissed: stop silently

        await ctx.exec(`some-tool ${name}`, dir); // values restricted by a pattern first
        ctx.succeed('...');
    } catch (error) {
        ctx.fail(`...: ${reasonOf(error)}`);
    }
}
```

### Naming

- **Command files:** `camelCase` (e.g., `addModel.js`, `checkPractices.js`)
- **Model names (user input):** must be `PascalCase` — validated via `isPascalCase()`
- **ATOM gemspec:** `<atom-name>.gemspec` or `<atom_name>.gemspec` (handled by `hasGemspec`)

### Logging

Every user-visible operation logs to the `ExecutionContext` output channel via `ctx.log(msg)`. Use emoji prefixes:
- `❓️` — checking/validating
- `✅` — success
- `❌` — error/failure
- `⌛` — running a command
- `📝` — writing a file

Never use `console.log` for user output. Never pass `outputChannel` to `check.js` functions.

### Error Handling

- A guard that fails throws an `Error` whose message the user can act on; the command's one `catch` shows it with `ctx.fail`.
- `ctx.exec` rejects on a non-zero exit; only `checkPractices.js` uses `ctx.execAllowNonZero` (`docs/agents/commands.md`).

# Commands

> `CLAUDE.md` points here; keep this file accurate whenever the behaviour it describes changes.

The extension is a thin front end (thecore_devcontainer#76): every command asks for its inputs, then
runs `thecore-workspace` or `thecore_generators`. It has no templates, no setup logic and no
devcontainer command. New behaviour belongs in those tools, not here.

| Command ID | File | Runs |
|---|---|---|
| `thecore.createApp` | `createApp.js` | `thecore-workspace add-app --new <name> [--forge … [--owner …]]` |
| `thecore.createATOM` | `createATOM.js` | `thecore-workspace add-atom --new <name> [--forge … [--owner …]]` |
| `thecore.addModel` | `addModel.js` | `rails g model <Name> [<columns>]` |
| `thecore.addMigration` | `addMigration.js` | `rails g migration <Name> [<columns>]` |
| `thecore.addRootAction` | `addRootAction.js` | `rails g thecore:root_action <name>` |
| `thecore.addMemberAction` | `addMemberAction.js` | `rails g thecore:member_action <name>` |
| `thecore.addCollectionAction` | `addCollectionAction.js` | `rails g thecore:collection_action <name>` |
| `thecore.checkPractices` | `checkPractices.js` | `rails thecore:check_practices -- --json` |

Every command is in the Explorer's folder menu and in the Command Palette. `extension.js`'s
`COMMANDS` table registers them; `package.json`'s `contributes` declares the same ids
(`test/extension.test.js` compares the two).

## Create App / Create ATOM

`libs/createCommand.js`. It runs in the root of the Workspace of the clicked folder, else of the first
open folder that is in one (the nearest folder up with `WORKSPACE.md`), and stops before any prompt
when there is none or `thecore-workspace` is not on PATH (the Workspace is not open in its
devcontainer).

- **Name**: the tool's own rule (`[a-z][a-z0-9_-]*`), checked while typing.
- **Forge**: "The Workspace's forge" sends no flag, so the tool reads `WORKSPACE.md` or the umbrella's
  own remote. GitHub or GitLab sends `--forge`, plus `--owner` when the next prompt is filled in; the
  tool requires an owner when the Workspace itself is on the other forge. The tool looks for a plain
  GitLab group on the Workspace's own server when the Workspace is on GitLab, else on `$GITLAB_HOST` or
  gitlab.com; a URL names any other server. The prompt says so (`OWNER_PROMPTS`): keep it true.

Everything else (generation, git, CI, forge project and protections, submodule, databases, private by
default) is the tool's. Its other options (`--public`, `--licence`, `--summary`…) are terminal only:
`thecore-workspace help add-app`.

## The generator commands

`libs/generatorCommand.js` (`recordCommand` for model and migration, `actionCommand` for the three
RailsAdmin action kinds) and `checkPractices.js` share `libs/generatorTarget.js`, which picks the
Target and the app to run from:

1. **Target.** The clicked folder's own repo: `apps/<app>`, an app checkout in `worktrees/<name>`, or
   `atoms/<atom>` (never its `test/dummy`). Clicked elsewhere in the Workspace, or from the Command
   Palette, the user picks one of its apps and ATOMs; a single one is taken without asking. Outside a
   Workspace, the open folder when it is a host app. A folder under any `vendor/submodules/<x>` is
   refused with a message pointing to `atoms/`: it would otherwise work on the host app around it.
2. **Host app.** An app runs its own generators. An ATOM's bundle doesn't have `thecore_generators`,
   so they run from a host app of the Workspace with `--atom=<atom>`; with several apps the user picks,
   with none the command is refused.
3. **`thecore_generators` guard** (`libs/thecoreGeneratorsGuard.js`). Without the gem in the app's
   Gemfile, `rails g model|migration` silently falls back to plain Rails and the `thecore:*` ones don't
   exist. A warning offers "Add & Bundle Install" (`gem "thecore_generators", "~> 3.24"` in the
   `group :development` block); dismissing it stops the command. It runs before any other prompt.

Then `bundle install && rails g … [--atom=<atom>] --non-interactive` runs in the host app's root.

- **`~> 3.24`** is the first version that finds ATOMs in the Workspace's `atoms/`. An app locked on an
  older one refuses `--atom` naming `vendor/submodules/`: run `bundle update thecore_generators`.
- **`--atom=`, not the current folder**: plain `rails` moves to the app's root before generating.
- **`--non-interactive`**: no terminal is behind the shell, so a prompt would hang.
- The action commands refuse an action whose `.rb` already exists (`lib/<kind>_actions` in an ATOM,
  `config/<kind>_actions` in an app, `docs/adr/0001-main-app-actions-live-in-config.md`).

## Check Practices

`checkPractices.js` parses the task's JSON into VS Code diagnostics grouped by file. When a violation
is `fixable`, a Yes/No QuickPick runs the task again with `--fix`, without a second `bundle install`,
and shows what remains.

- **`ctx.execAllowNonZero`, not `ctx.exec`**: the task exits 1 while an error-severity violation
  remains, which is a report, not a failure. A run whose output has no payload is the failure.
- **`extractJson`**: Rails prints boot noise on stdout before the payload, and a gem could log JSON
  after it, so the last line that parses and has a `violations` array is taken.

## Failures

`perform` never rejects: everything after `ctx.show()` is in a `try`, and `ctx.fail` writes the error
to the output channel and shows it. `reasonOf(error)` (`libs/os.js`) reduces a failed command to the
last line of its stderr; the channel has the full output.

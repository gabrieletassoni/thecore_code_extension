# Thecore VS Code Extension

A Visual Studio Code extension for [Thecore 3](https://github.com/gabrieletassoni/thecore) Workspaces: it runs [`thecore-workspace`](https://github.com/gabrieletassoni/thecore_devcontainer) and [`thecore_generators`](https://github.com/gabrieletassoni/thecore_generators) from the editor. The terminal and the extension do the same thing; the extension has no templates of its own.

## Installation

### From the VS Code Marketplace

Search for **Thecore** in the Extensions view (`Ctrl+Shift+X`) and click **Install**.

### From a VSIX file

Download the `.vsix` file from the [Releases page](https://github.com/gabrieletassoni/thecore_code_extension/releases), then run `Extensions: Install from VSIX...` from the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`).

## Commands

Every command is in the Explorer's context menu on a folder and in the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`, type `Thecore`).

### Create an app or an ATOM

| Title | Runs in the Workspace |
|---|---|
| Thecore 3: Create an App | `thecore-workspace add-app --new <name>` |
| Thecore 3: Create an ATOM | `thecore-workspace add-atom --new <name>` |

Both ask for the name and the forge: the Workspace's own (from `WORKSPACE.md`), GitHub or GitLab, the last two with an optional account or group (its URL, for a server that isn't the Workspace's own). The new repo is generated, put on the forge (private) and added to the Workspace under `apps/` or `atoms/`. For the other options, run the command in a terminal: `thecore-workspace help add-app`.

### Generate code in an app or an ATOM

| Title | Runs in the app or ATOM picked |
|---|---|
| Thecore 3: Add a Model | `rails g model` |
| Thecore 3: Add a DB Migration | `rails g migration` |
| Thecore 3: Add a Root Action | `rails g thecore:root_action` (a top-level entry of the `rails_admin` UI) |
| Thecore 3: Add a Member Action | `rails g thecore:member_action` (a per-row button of a list) |
| Thecore 3: Add a Collection Action | `rails g thecore:collection_action` (acts on a model's whole list) |
| Thecore 3: Check Practices | `rails thecore:check_practices`, shown as VS Code diagnostics, with an offer to fix what can be fixed |

- Right-click a folder of an app (`apps/<app>`, `worktrees/<name>`) or of an ATOM (`atoms/<atom>`) to work on it. Anywhere else, and from the Command Palette, the extension asks which one.
- An ATOM's generators run from one of the Workspace's host apps (`--atom=<atom>`); with several apps the extension asks which. So the Workspace needs at least one host app: with ATOMs only, these commands are refused.
- An ATOM checked out under an app's `vendor/submodules/` is refused: work on it in the Workspace's `atoms/`.
- A host app opened on its own, outside a Workspace, works too.

What the generators write is documented in [`thecore_generators`](https://github.com/gabrieletassoni/thecore_generators).

#### Missing `thecore_generators`

Without `thecore_generators` in the app's `Gemfile`, Rails would generate plain files or not know the command. The extension warns first and offers **Add & Bundle Install**, which adds `gem "thecore_generators", "~> 3.24"` to the `group :development` block and runs `bundle install`. Dismissing the warning stops the command. An app locked on an older version needs `bundle update thecore_generators` to work on the ATOMs of a Workspace.

## Requirements

Open the Workspace in its devcontainer: the dev image has `thecore-workspace`, Ruby, Rails and Bundler. Creating a Workspace (`thecore-workspace new`) is done from a terminal, see [thecore_devcontainer](https://github.com/gabrieletassoni/thecore_devcontainer).

## Publishing a new release

Releases are automated via GitHub Actions. Use the npm release scripts from a terminal — never create git tags manually.

```bash
npm run release:patch   # x.y.Z → x.y.(Z+1)  — bug fixes
npm run release:minor   # x.Y.z → x.(Y+1).0  — new features
npm run release:major   # X.y.z → (X+1).0.0  — breaking changes
```

Each command updates `package.json`, commits, tags, and pushes. GitHub Actions then runs tests, packages the `.vsix`, attaches it to a GitHub Release and publishes the same file to Open VSX and the VS Code Marketplace through trusted publishing, with no stored token. See [PUBLISHING.md](PUBLISHING.md).

## Contributing

Contributions are welcome. Please open a pull request or create an issue to propose changes or report bugs.

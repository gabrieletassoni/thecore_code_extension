# Change Log

All notable changes to the "thecore" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [Unreleased]

### Security
- Development dependency `minimatch` updated for GHSA-p9q2-3w37-w9wr (moderate, CPU use at compile time). It is not in the published `.vsix`.
- Development dependency `glob` updated to 15 for GHSA-ph72-6qx5-m2gq and GHSA-w4g8-mp59-hhc3 (moderate, ignore patterns bypassed), with the `minimatch` it requires. It is not in the published `.vsix`.

### Changed
- The VS Code Marketplace step can fail the release, like Open VSX: its trusted publishing worked for 3.16.1 (thecore_devcontainer#110), so the manual upload is no longer part of a release.
- A release that failed halfway can be re-run: it publishes the `.vsix` already on the GitHub release and passes over a registry that has the version (`PUBLISHING.md`).

## [3.16.1]

The release publishes with no stored token (thecore_devcontainer#110, spec thecore_devcontainer#101).

### Changed
- Open VSX gets the release through trusted publishing, required: the workflow's OIDC token replaces the `OVSX_PAT` secret, and an unregistered workflow fails the run instead of falling back to a token.
- The VS Code Marketplace gets the same `.vsix` from the workflow too (`vsce publish --oidc`), as its last step. It cannot fail the release: a refusal leaves a warning that names the manual upload.
- One `.vsix` is packaged once and the same file goes to the GitHub release, Open VSX and the Marketplace.
- `PUBLISHING.md`, `README.md` and the agent docs describe only this way; the Azure DevOps token instructions and the `deploy` script are gone.

### Security
- The release workflow grants no permission by default; its job has only `contents: write` and `id-token: write`. `ovsx` is a pinned development dependency instead of a version fetched by `npx` at release time.

## [3.16.0]

The extension becomes a thin front end over a Thecore Workspace: no templates, no setup logic, no devcontainer command (#55, thecore_devcontainer#76).

### Changed
- "Create an App" and "Create an ATOM" ask for the name and the forge, then run `thecore-workspace add-app --new` / `add-atom --new` in the open Workspace.
- "Add a Model", "Add a DB Migration", the three action commands and "Check Practices" work on an app (`apps/`, `worktrees/`) or ATOM (`atoms/`) of the Workspace: the clicked one, else one picked from a list (also from the Command Palette). An ATOM's generators run from a host app of the Workspace, picked when there are several. A folder under `vendor/submodules/` is refused, pointing to `atoms/`.
- The `thecore_generators` guard adds `"~> 3.24"`, the first version that finds ATOMs in the Workspace's `atoms/`.
- A failed command's dialog shows the last line of its error; the output channel also shows what it printed.

### Fixed
- A command that printed more than 1 MiB was killed halfway.

### Removed
- "Setup Devcontainer" (the Workspace's devcontainer comes from `thecore-workspace new`/`update`), the `templates/` folder, the headless `thecore` CLI, whose only command it was, and the never registered "Release App".
- The runtime dependencies `commander`, `js-yaml` and `lodash`, and the development dependency `jsonc-parser`.
- `yarn.lock` and `.yarnrc`: npm is the only package manager.

### Security
- The development tools are up to date, with no known advisory left; a new CI workflow blocks on `npm audit`, lint, tests and packaging, and the release workflow on `npm audit` (#57).

## [3.15.1]

### Changed
- The `thecore_generators` Gemfile guard ("Add & Bundle Install") adds `gem "thecore_generators", "~> 3.19"` instead of `"~> 3.10"`: 3.19.0 is the first `thecore:atom` that accepts Create ATOM's `--with`, and an older one would drop it silently (#52).

## [3.15.0]

### Added
- "Thecore 3: Create an ATOM" asks which Thecore ATOMs the new ATOM depends on: a multi-select, nothing preselected, of the ATOMs the app's `Gemfile.lock` resolves (`thecore_*` and `model_driven_api` gems, gems from a private gem server, gems checked out under `vendor/submodules/`; not `thecore_generators`), passed to `rails g thecore:atom` as `--with=a,b`. With nothing selected the ATOM depends only on Rails (`thecore` ADR 0012, needs `thecore_generators` 3.19.0). An app without a `Gemfile.lock` is refused before any prompt (#52).

### Removed
- `--skip-api-admin-deps` is no longer sent: `thecore:atom` 3.19.0 no longer adds `model_driven_api`/`thecore_ui_rails_admin` unconditionally (#52).

## [3.14.0]

### Removed
- "Thecore 3: Create App" no longer writes `config/sidekiq.yml`, and "Thecore 3: Setup Devcontainer"'s `docker-compose.yml` no longer has a `redis` service, `depends_on: redis` or `REDIS_URL`. Release/3 apps run jobs on Solid Queue and Action Cable on Solid Cable in their own PostgreSQL (`thecore` ADR 0017); the App template (`thecore_generators` 3.18.0, thecore_generators#29) and `thecore`'s `samples/devcontainer/` already match (#51).

## [3.13.1]

### Fixed
- `npm test` starts on Node 26: mocha 10's bundled yargs 16 was loaded as ESM there. mocha 12 (Node 20.19+ / 22.12+); the suite passes on Node 24 (CI) and 26 (#49).
- `npm run lint` parses every file again (`ecmaVersion` 2018 rejected `catch` without a binding in `libs/check.js`) and reports no warnings: the `out/` bundle is ignored, dead variables and unused loader-hook parameters are gone, and unused `_`-prefixed parameters are allowed (the VS Code mock's, `rubyOnRailsAppValidity`'s kept `_hideErrorMessage`) (#47).
- `CHANGELOG.md` had two `## [3.11.0]` headings: the 3.11.0 release renamed every `## [Unreleased]`, including the template's "Initial release" stub at the bottom, which is now gone. `PUBLISHING.md` says to rename only the top one, and `test/changelog.test.js` fails on a repeated version or a second `[Unreleased]` (#48).

## [3.13.0]

### Added
- "Thecore 3: Setup Devcontainer" adds the services for on-demand Rails system tests (`thecore` ADR 0010, #50) to `docker-compose.yml`: `selenium` (`selenium/standalone-chromium:4.54.0`, with `SELENIUM_URL=http://selenium:4444` on the app container) and `ldap` (`osixia/openldap:1.5.0`, test-only admin `cn=admin,dc=example,dc=com` / `admin`), which loads the newly scaffolded `.devcontainer/ldap-users.ldif` (one test user). Same content as `thecore`'s `samples/devcontainer/`; the App template fetches the matching `test/application_system_test_case.rb` and smoke test. `bin/rails test:system` runs them; CI's `bin/rails test` skips them.

## [3.12.0]

### Added
- "Thecore 3: Setup Devcontainer" scaffolds `.devcontainer/docker-socket-gid.sh`, run last by `initializeCommand` on the host, and `docker-compose.yml` adds its result to the app container with `group_add: ["${DOCKER_SOCKET_GID:-996}"]`. The bind-mounted `docker.sock` keeps the host's group id, which rarely matches the image's `docker` group (996), so `docker` as `vscode` failed with `permission denied` and worked only through `sudo`. The script writes the socket's gid to `.devcontainer/.env`; a new scaffolded `.devcontainer/.gitignore` keeps that per-host file out of git (Rails' `.gitignore` only covers `/.env*` at the root). Same file as `thecore_devcontainer/.devcontainer/docker-socket-gid.sh` (its ADR 0006), tested there by `test/docker-socket-gid.sh`. ADR 0003.

## [3.11.0]

### Added
- "Thecore 3: Add a Collection Action" (`thecore.addCollectionAction`, `commands/addCollectionAction.js`), the third action command next to Add a Root Action and Add a Member Action. Same thin wrapper: guard checks, the `thecore_generators` guard, the snake_case name, an "already exists" pre-flight on `collectionActionsDir()` (`lib/collection_actions` in an ATOM, `config/collection_actions` in the Main App), then `bundle install && rails g thecore:collection_action "<name>" [--atom=<name>] --non-interactive` (`thecore_generators` >= 3.9.0, already covered by the guard's `~> 3.10`).
- "Thecore 3: Setup Devcontainer" scaffolds `.devcontainer/heal-stale-containers.sh`, run by the new `initializeCommand` on the host before `docker compose up`. VS Code starts a compose devcontainer with `--no-recreate`, so containers stopped while their network was deleted (a `docker network prune`, a Docker upgrade) failed every start with `network <id> not found`, reboots included. The script removes that project's containers so compose recreates them; volumes are kept, healthy or running projects are untouched. Same file as `thecore_devcontainer/.devcontainer/heal-stale-containers.sh`, whose `test/heal-stale-containers.sh` covers it against a real Docker daemon.

### Changed
- "Thecore 3: Setup Devcontainer" scaffolds the same devcontainer as `thecore`'s `samples/devcontainer/` (spec #5 in `thecore_devcontainer`). The `~/.bundle`, `~/.gem`, `~/.claude` and `~/.claude.json` mounts are active, and `initializeCommand` creates those host paths when missing (`~/.claude.json` as `{}`) before healing stale containers, so a fresh machine still starts the container. `docker-compose.yml` runs the app container as `user: vscode`. `postCreateCommand` runs `bundle update` instead of `bundle update --all`, and the new `.devcontainer/github-accounts.sh` after `link-host-home.sh`: git uses the right forwarded SSH key for each GitHub account. `link-host-home.sh`, `check-plugins.sh`, `create-db-user.sql` and `backend.code-workspace` are now the samples' files. Only the project name and the workspace folder (`/workspaces/project/backend`) still differ. The gh/glab config mounts stay commented out.

## [3.10.0]

### Changed
- "Thecore 3: Setup Devcontainer" (`commands/setupDevContainer.js`) no longer vendors Matt Pocock's skills into new apps: it scaffolds `.devcontainer/link-host-home.sh` and `.devcontainer/check-plugins.sh`, and `postCreateCommand` runs them instead of `npx skills update` and `prune-deleted-skills.sh`. Skills come from the `mattpocock-skills` Claude Code plugin on the host, exposed through the `~/.claude` mounts (still commented out by default). Same mechanism `thecore/samples/devcontainer/`, which `createApp` already uses, and the `thecore_devcontainer` images, which no longer ship `prune-deleted-skills.sh`.
- This repo's own `.devcontainer` uses the host plugin too; the vendored `.agents/skills/`, `.claude/skills` and `skills-lock.json` are gone.
- `CONTEXT.md` renamed to `GLOSSARY.md`.
- `CLAUDE.md`: new "Security scanning" (CodeQL, secret scanning with push protection, Dependabot on `package-lock.json`) and "Agent skills" (GitHub Issues as tracker, `docs/agents/`) sections.

## [3.9.0]

### Changed
- `commands/createApp.js` — now shells out to the App application template (`rails new -m <app_template.rb URL>`, requires `thecore_generators` >= 3.12.0 for its non-interactive mode) for the Rails skeleton, Gemfile stack, both CI files, devcontainer/CLAUDE.md assets, and the installer chain — instead of hand-rolling all of it in JS. `THECORE_APP_TEMPLATE_NON_INTERACTIVE=1 THECORE_APP_TEMPLATE_RUN_INSTALLERS=true` preserve the command's always-zero-prompt, always-installs-everything behavior exactly. Still owns, unchanged: `config/sidekiq.yml`, the `version` file, a `development.rb` patch, the custom `.gitignore`, `vendor/custombuilds`/`vendor/deploytargets`, `db:create`/`migrate`/`thecore:db:seed`, `.dockerignore` removal, and git init — now a single "Initial commit" instead of two (closes #41)
- `CLAUDE.md` — new `createApp` subsection; corrected a "dual-context" terminology mislabel that had crept in for `createATOM`/`createApp` (both are actually single-context, host-app-only)

## [3.8.0]

### Added
- `bin/thecore.js` — headless CLI, installable via `npm install -g` directly from this repo (not published to the npm registry). One subcommand today: `thecore setup-dev-container --name <name>`, equivalent to "Thecore 3: Setup Devcontainer" but scriptable without VS Code (closes #39)
- `bin/vscode-shim.js` — minimal `vscode` API surface (`window.createOutputChannel`/`showErrorMessage`/`showInformationMessage`/`showWarningMessage`/`showInputBox`, `workspace.workspaceFolders`) letting `commands/setupDevContainer.js` run unmodified outside VS Code
- `commander` added as a runtime dependency

### Changed
- `.vscodeignore` — excludes `bin/**` from the packaged `.vsix` (no purpose inside the VS Code extension runtime)
- `CLAUDE.md` — new "Headless CLI" section documenting the install path; `bin/`/`test/bin/` added to the directory structure tree; `commander` added to the Dependencies table

## [3.7.0]

### Changed
- `commands/createATOM.js` — now a thin wrapper shelling out to `rails g thecore:atom` (requires `thecore_generators` >= 3.10.0) instead of rendering templates and writing files itself; the same six VS Code dialog prompts (name/summary/description/author/email/url) are collected and passed through as `--non-interactive` flags. No more `mkdir`, template rendering, or CI YAML generation on the extension side (closes #40)
- `libs/thecoreGeneratorsGuard.js` — `GEM_LINE` bumped to `~> 3.10`
- `CLAUDE.md` — documents `createATOM`'s new delegation shape; corrects the "dual-context commands" summary (`createApp` is now the only command left doing its own file placement)

### Removed
- `templates/createATOM/` (`abilities.rb`, `after_initialize.rb`, `assets.rb`, `seeds.rb`) — no longer read by anything, since `createATOM.js`'s own delegation was their last reader

## [3.6.1]

### Fixed
- `CLAUDE.md` — no longer claims "no ATOM generator exists yet"; now accurately states `thecore_generators`' `thecore:atom` generator exists (3.10.0/3.11.0, `thecore`'s ADR 0006) but `createATOM.js` itself hasn't been delegated to it yet (tracked separately, mirroring the #36/#37/#38 pattern)
- `CONTEXT.md` — "Scaffold Files" glossary entry corrected: `lib/<atom_name>/abilities.rb` → `config/initializers/abilities.rb`

## [3.6.0]

### Changed
- `commands/addRootAction.js`/`commands/addMemberAction.js` — now thin wrappers shelling out to `rails g thecore:root_action`/`thecore:member_action` (requires `thecore_generators` >= 3.5.0/3.6.0) instead of rendering templates and writing files themselves; no more locale YAML merging, `after_initialize.rb`/`assets.rb` writes, or stdout-scraping on the extension side (closes #36, #37)
- `commands/checkPractices.js` — now a thin wrapper shelling out to `rails thecore:check_practices -- --json[ --atom=NAME]` (requires `thecore_generators` >= 3.6.0) instead of scanning the filesystem, checking markers, or rendering templates itself; without `--atom` it now scans the main app plus every ATOM under `vendor/submodules/` in one pass — broader than before, which only ever looked at the invoking context. Re-invokes with `--fix` on the same confirmation QuickPick as before, applying every fixable violation in one pass with no client-side fix logic remaining (closes #38)
- `libs/os.js`/`libs/executionContext.js` — new `execShellAllowNonZero`/`ctx.execAllowNonZero`, used only by `checkPractices.js`, since `rails thecore:check_practices` exits non-zero whenever it finds violations as its normal reporting convention, not a failure
- `libs/thecoreGeneratorsGuard.js` — `GEM_LINE` bumped to `~> 3.6`
- `CONTEXT.md` — add "Application Template"/"Setup Devcontainer" glossary terms (thecore's ADR 0005)
- `README.md`/`AGENTS.md`/`CONTEXT.md` — fixed stale descriptions claiming `addRootAction.js`/`addMemberAction.js` move files themselves and `checkPractices.js` does its own scanning/marker-checking/fix-application

### Removed
- `templates/addRootAction/`, `templates/addMemberAction/`, `templates/shared/action.scss` — no longer read by anything, since `checkPractices.js`'s own `--fix` was their last reader
- `libs/check.js` — `hasUnreplacedTokens`/`hasSkeletonMarker`, used only by the pre-delegation detection logic this release removes

## [3.5.0]

### Added
- `templates/setupDevContainer/devcontainer.json` — `Anthropic.claude-code` extension, `ghcr.io/devcontainers-extra/features/claude-code:2` feature, and `mounts` persisting `.claude`/`.claude.json`/`.bundle`/`.gem`/glab-cli config across container rebuilds
- `templates/setupDevContainer/docker-compose.yml` — `RAILS_ENV`/`SECRET_KEY_BASE` dev defaults (required for JWT decoding) and a documented rationale for the `user: vscode` override
- `libs/thecoreGeneratorsGuard.js` — `confirmAndAddThecoreGenerators(ctx, gemfilePath)` warns and offers an "Add & Bundle Install" action when a host app's Gemfile is missing `thecore_generators`, preventing `addModel`/`addMigration` from silently falling back to un-hooked `rails generate` behavior (closes #34)
- `libs/check.js` — `hasThecoreGenerators(gemfileContent)` pure predicate, tolerant of quote style, version constraint, and `group` block nesting
- `libs/configs.js` — `insertGemIntoDevelopmentGroup(gemfileContent, gemLine)` pure content transform; reuses an existing bare `group :development do` block (e.g. Rails' own default `web-console` block) or creates one

### Changed
- `templates/setupDevContainer/devcontainer.json` — `postCreateCommand` now self-heals `/usr/local/bundle` ownership before bundling and runs `npx skills update --project --yes`, matching the convention adopted across host apps
- `templates/setupDevContainer/backend.code-workspace` — associate `Gemfile.base` (not `Gemfile`) with the `gemfile` language, matching the file the generated devcontainer actually formats
- `commands/createApp.js` — generated `.gitlab-ci.yml` now gates `build`/`to-dev`/`to-prod` on `only: changes: [version]` (skipping tag pipelines) instead of running on every commit, matching the convention adopted across host apps; newly-created apps' Gemfiles now include `thecore_generators` in the dev group automatically, so they never hit the guard above
- `commands/addModel.js`/`commands/addMigration.js` — now thin wrappers delegating to the `thecore_generators` gem's `rails g model`/`rails g migration` hook: no more templating `Api::`/`RailsAdmin::`/`Endpoints::` concern files, patching `include` lines into the model, parsing `rails g` stdout to relocate files, or `fs.renameSync` ATOM relocation for migrations. `addModel.js` no longer passes `--skip-test-framework`. Both now pass `--atom=<name>` (ATOM context only) and `--non-interactive` to the shelled-out command instead (closes #32); both also guard against a missing `thecore_generators` Gemfile dependency before collecting input (closes #34)

### Removed
- `templates/addModel/api_concern.rb`, `rails_admin_concern.rb`, `endpoints_concern.rb` — no longer rendered; `thecore_generators` supplies the equivalent starter files behind `--with-api-concern`/`--with-admin-concern` when a `rails g model` invocation needs them

## [3.1.8]

### Fixed
- Replace non-existent `ghcr.io/devcontainers-extra/features/graphviz:1` with `ghcr.io/devcontainers-extra/features/apt-packages:1` (packages: graphviz) in `templates/setupDevContainer/devcontainer.json`

## [3.1.6]

### Added
- `libs/workspaceContext.js` — `ATOMContext` / `AppContext` discriminated union with a `from(folder)` factory; centralises all workspace path derivation
- `libs/executionContext.js` — `ExecutionContext` deep module owning `OutputChannel`, `workspace`, `check` (`CheckContext`), and `write` (`WriteContext`) per command invocation
- `libs/commandRunner.js` — imperative builder for guard checks (`runner.check(result, onFail)`) and user input collection (`runner.input({prompt, validate, optional})`)
- `test/helpers/makeCtx.js` — shared stub factory for command unit tests (`makeCtx`, `makeAtomWorkspace`, `makeAppWorkspace`)
- `AGENTS.md` — AI agent guidance with architecture facts, testing strategy, and command conventions

### Changed
- All 7 commands migrated from `perform(folder)` to `perform(ctx)` using `ExecutionContext`
- All commands now use `CommandRunner` for guard checks and user input collection
- `libs/check.js` — stripped `outputChannel` parameters; functions are now pure predicates
- `libs/configs.js` — stripped `outputChannel` parameters; functions are now pure file I/O
- `railsStyleKey` moved from `libs/configs.js` to `libs/helpers.js`
- `setupDevContainer.js` imports `railsStyleKey` from `libs/helpers` instead of `libs/configs`
- `CheckContext` delegates to `check.js`; `WriteContext` delegates to `configs.js` — no more duplicated logic
- Command tests rewritten to use `makeCtx()` stub — no `proxyquire` required in command tests
- Updated `CLAUDE.md` and `README.md` to reflect current architecture


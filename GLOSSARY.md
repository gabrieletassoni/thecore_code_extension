# Thecore VS Code Extension

A front end over a Thecore 3 Workspace: its host applications and their modular engines. This glossary covers the extension's domain language; the Thecore framework itself is documented upstream.

## Language

**Workspace**:
The folder holding `WORKSPACE.md`, with Main Apps in `apps/` (ticket checkouts in `worktrees/`) and ATOMs in `atoms/`, created and maintained by `thecore-workspace` (thecore_devcontainer).
_Avoid_: VS Code workspace (say "open folder")

**ATOM**:
A self-contained Rails engine, packaged as a gem, checked out once under the Workspace's `atoms/` and extending the Main Apps that use it.
_Avoid_: submodule (alone), plugin, engine

**Main App**:
A host Thecore 3 Ruby on Rails application, under the Workspace's `apps/`, into which ATOMs are mounted. "Host app" in user-visible text.
_Avoid_: app (ambiguous), workspace, main ruby on rails app

**Root Action**:
A `rails_admin` backend UI action presented as a top-level navigation entry, not bound to any record.

**Member Action**:
A `rails_admin` backend UI action bound to a single record, presented as a per-row button in a model's list view.

**Collection Action**:
A `rails_admin` backend UI action bound to a model's list as a whole rather than to one record (e.g. saving or loading list filters).

**Target**:
What a Dual-context Command generates code into: the Main App or ATOM whose folder tree was clicked, otherwise the one the user picks.
_Avoid_: context (collides with VS Code's "context menu" and `ExecutionContext`)

**Dual-context Command**:
An extension command that works on either kind of Target: Add a Model, Add a DB Migration, Add a Root Action, Add a Member Action, Add a Collection Action, Check Practices. For an ATOM it runs from a Main App of the Workspace with `--atom=<name>`; `thecore_generators` places the files.
_Avoid_: ATOM command, app command

**Action Companions**:
The complete set of files that must accompany a Root Action, Member Action or Collection Action `.rb` file for it to be fully functional: a view (`.html.erb`), a JavaScript asset (`.js`), a stylesheet (`.scss`), locale entries in each `config/locales/*.yml`, and a `require` line in `after_initialize.rb`.
_Avoid_: action files (too broad), related files

**Practices Audit**:
The operation performed by the Check Practices command: scanning an ATOM or Main App for conformance with Thecore structural conventions and emitting VS Code diagnostics for every Violation found.
_Avoid_: linting, validation, code check

**Violation**:
A single non-conformance detected during a Practices Audit, reported as a VS Code diagnostic with a file path, line number, message, and severity (`Error` or `Warning`). May carry an auto-fix.
_Avoid_: error, warning, issue (too generic)

**Fixable Violation**:
A Violation whose JSON `fixable` field is `true`. Since thecore_code_extension#38, this is a plain boolean, not an executable fix the extension runs itself — the extension re-invokes `rails thecore:check_practices --fix` on user consent (via the QuickPick prompt after the audit) and `Thecore::CheckPractices` applies it and reports what remains.
_Avoid_: auto-fix (alone), suggestion

**Skeleton Marker**:
A string that must be present in a generated file as structural evidence that the file was produced from the correct Thecore template (e.g. `RailsAdmin::Config::Actions.add_action`, `Rails.application.configure do`). Checked entirely on the Ruby side by `Thecore::CheckPractices` (in `thecore_generators`) since thecore_code_extension#38 — the extension no longer checks markers itself (`hasSkeletonMarker` in `libs/check.js` was removed alongside that delegation).
_Avoid_: landmark, anchor

**Thecore Generators Guard**:
The pre-flight check `addModel`/`addMigration`/`addRootAction`/`addMemberAction`/`addCollectionAction`/`checkPractices` all run against the `Gemfile` of the Main App that runs the generators before shelling out to `rails`, verifying it depends on `thecore_generators` — without which `rails generate model`/`migration` still succeed but silently skip all Thecore-aware behavior, and `thecore:root_action`/`thecore:member_action`/`thecore:collection_action`/`thecore:check_practices` fail outright (they don't exist without the gem). On a missing dependency, a confirm-to-fix prompt (`libs/thecoreGeneratorsGuard.js`) offers to add the gem (inside a `group :development do ... end` block) and run `bundle install`; dismissing it aborts the command.
_Avoid_: gem check (too generic), dependency check

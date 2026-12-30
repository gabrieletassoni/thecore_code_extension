# Directory structure

> `CLAUDE.md` points here; keep this file accurate whenever the behaviour it describes changes.

```
.
├── extension.js              # Registers the 8 commands (COMMANDS table)
├── commands/                 # One file per command, each exports perform(ctx)
│   ├── createApp.js  createATOM.js                                    # libs/createCommand.js
│   ├── addModel.js  addMigration.js                                   # libs/generatorCommand.js
│   ├── addRootAction.js  addMemberAction.js  addCollectionAction.js   # libs/generatorCommand.js
│   └── checkPractices.js     # The practices audit as VS Code diagnostics
├── libs/                     # docs/agents/key-libraries.md
├── test/
│   ├── setup.js              # Global require hook: require('vscode') returns the mock
│   ├── vscode.mock.js        # Lightweight VS Code API mock
│   ├── helpers/makeWorkspace.js  # A Workspace on disk, a ctx with its shell stubbed, prompt answers
│   ├── create.test.js        # Create App / Create ATOM
│   ├── generators.test.js    # The five rails g commands and the Gemfile guard
│   ├── targets.test.js       # Which app or ATOM a generator command works on
│   ├── checkPractices.test.js
│   ├── extension.test.js     # Registration, package.json, what must not come back
│   ├── changelog.test.js     # One CHANGELOG heading per version (#48)
│   ├── releaseWorkflow.test.js # main.yml: order, permissions, one .vsix, no stored token
│   ├── releaseVsix.test.js   # .github/scripts/release-vsix with a gh stand-in
│   └── libs/os.test.js
├── .github/workflows/ci.yml   # Pull requests, release/3, nightly: npm audit, lint, tests, package
├── .github/workflows/main.yml # On a version tag: npm audit, tests, .vsix, GitHub Release, Open VSX, Marketplace (trusted publishing, no token)
├── .github/scripts/release-vsix # The .vsix of a version on its GitHub Release: find it (re-run) or attach it
├── .devcontainer/            # This repo's own dev container
├── .vscode/  assets/logo.png  package.json  .eslintrc.json  .mocharc.yml  jsconfig.json
├── .npmrc                    # tag-version-prefix= : tags are "3.1.6", not "v3.1.6"
└── out/                      # Build output (git-ignored, never edit)
```

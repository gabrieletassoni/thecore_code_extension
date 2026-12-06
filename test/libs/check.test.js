'use strict';

const assert = require('assert');
const sinon = require('sinon');
const fs = require('fs');
const path = require('path');
const vscode = require('vscode'); // resolved to test/vscode.mock.js via setup.js

const {
    workspaceExixtence,
    workspaceEmptiness,
    rubyOnRailsAppValidity,
    fileExistence,
    commandExistence,
    isPascalCase,
    hasGemspec,
    isDir,
    isFile,
    hasThecoreGenerators,
    thecoreAtomsInLockfile,
} = require('../../libs/check');

const ATOM_DIR = path.resolve(__dirname, '../samples/atom');

describe('libs/check', () => {
    afterEach(() => sinon.restore());

    // ── workspaceExixtence ─────────────────────────────────────────────────────

    describe('workspaceExixtence', () => {
        it('returns true when workspace folders are defined', () => {
            vscode.workspace.workspaceFolders = [{ uri: { fsPath: '/ws' } }];
            assert.strictEqual(workspaceExixtence(), true);
        });

        it('returns false when workspace folders are undefined', () => {
            vscode.workspace.workspaceFolders = undefined;
            assert.strictEqual(workspaceExixtence(), false);
            vscode.workspace.workspaceFolders = [{ uri: { fsPath: '/ws' } }];
        });
    });

    // ── workspaceEmptiness ────────────────────────────────────────────────────

    describe('workspaceEmptiness', () => {
        afterEach(() => {
            vscode.workspace.workspaceFolders = [{ uri: { fsPath: '/ws' } }];
        });

        it('returns true with exactly one workspace folder', () => {
            vscode.workspace.workspaceFolders = [{ uri: { fsPath: '/ws' } }];
            assert.strictEqual(workspaceEmptiness(), true);
        });

        it('returns false with more than one workspace folder', () => {
            vscode.workspace.workspaceFolders = [
                { uri: { fsPath: '/ws1' } },
                { uri: { fsPath: '/ws2' } },
            ];
            assert.strictEqual(workspaceEmptiness(), false);
        });
    });

    // ── rubyOnRailsAppValidity ────────────────────────────────────────────────

    describe('rubyOnRailsAppValidity', () => {
        beforeEach(() => {
            vscode.workspace.workspaceFolders = [{ uri: { fsPath: '/ws' } }];
        });

        it('returns a dirs object when all required directories exist', () => {
            sinon.stub(fs, 'existsSync').returns(true);
            const result = rubyOnRailsAppValidity(false);
            assert.ok(result, 'expected a truthy dirs object');
            assert.strictEqual(result.workspaceRoot, '/ws');
            assert.ok(result.appDir);
            assert.ok(result.vendorDir);
        });

        it('returns false when any required directory is missing', () => {
            sinon.stub(fs, 'existsSync').returns(false);
            assert.strictEqual(rubyOnRailsAppValidity(false), false);
        });

        it('returns false silently when hideErrorMessage is true', () => {
            sinon.stub(fs, 'existsSync').returns(false);
            const result = rubyOnRailsAppValidity(true);
            assert.strictEqual(result, false);
        });
    });

    // ── fileExistence ─────────────────────────────────────────────────────────

    describe('fileExistence', () => {
        it('returns true when the path exists', () => {
            sinon.stub(fs, 'existsSync').returns(true);
            assert.strictEqual(fileExistence('/some/file'), true);
        });

        it('returns false when the path does not exist', () => {
            sinon.stub(fs, 'existsSync').returns(false);
            assert.strictEqual(fileExistence('/missing'), false);
        });
    });

    // ── commandExistence ──────────────────────────────────────────────────────

    describe('commandExistence', () => {
        it('returns true for a command that is available (node)', () => {
            assert.strictEqual(commandExistence('node'), true);
        });

        it('returns false for a command that does not exist', () => {
            assert.strictEqual(
                commandExistence('definitely_not_a_real_command_xyz_999'),
                false
            );
        });
    });

    // ── isPascalCase ──────────────────────────────────────────────────────────

    describe('isPascalCase', () => {
        it('accepts a single capitalised word', () => assert.strictEqual(isPascalCase('Model'), true));
        it('accepts a compound PascalCase word', () => assert.strictEqual(isPascalCase('MyModel'), true));
        it('rejects snake_case', () => assert.strictEqual(isPascalCase('my_model'), false));
        it('rejects camelCase', () => assert.strictEqual(isPascalCase('myModel'), false));
        it('rejects ALL_CAPS', () => assert.strictEqual(isPascalCase('MY_MODEL'), false));
        it('rejects a leading-lowercase word', () => assert.strictEqual(isPascalCase('model'), false));
        it('rejects a word starting with a digit', () => assert.strictEqual(isPascalCase('1Model'), false));
        it('returns a string message for non-string input', () => {
            assert.strictEqual(typeof isPascalCase(42), 'string');
        });
    });

    // ── hasGemspec ────────────────────────────────────────────────────────────

    describe('hasGemspec', () => {
        it('returns the gemspec path when <atomName>.gemspec exists', () => {
            const result = hasGemspec(ATOM_DIR, 'atom');
            assert.ok(result, 'expected a truthy gemspec path');
            assert.ok(result.endsWith('atom.gemspec'));
        });

        it('returns false when no gemspec file can be found', () => {
            sinon.stub(fs, 'existsSync').returns(false);
            assert.strictEqual(hasGemspec('/no/gemspec', 'no_gemspec'), false);
        });

        it('finds the variant gemspec when the atom name contains dashes', () => {
            // First call: dash-named gemspec missing; second call: underscore variant present
            sinon.stub(fs, 'existsSync')
                .onFirstCall().returns(false)
                .onSecondCall().returns(true);
            const result = hasGemspec('/fake/my-atom', 'my-atom');
            assert.ok(result, 'expected variant gemspec to be found');
        });
    });

    // ── isDir ─────────────────────────────────────────────────────────────────

    describe('isDir', () => {
        it('returns true for an existing directory', () => {
            assert.strictEqual(isDir(ATOM_DIR), true);
        });

        it('returns false for a non-existent path', () => {
            assert.strictEqual(isDir('/definitely/not/there_xyz_999'), false);
        });

        it('returns false when the path points to a file', () => {
            const gemspecPath = path.join(ATOM_DIR, 'atom.gemspec');
            assert.strictEqual(isDir(gemspecPath), false);
        });
    });

    // ── isFile ────────────────────────────────────────────────────────────────

    describe('isFile', () => {
        const gemspecPath = path.join(ATOM_DIR, 'atom.gemspec');

        it('returns true for an existing file', () => {
            assert.strictEqual(isFile(gemspecPath), true);
        });

        it('returns false for a non-existent path', () => {
            assert.strictEqual(isFile('/definitely/not/there_xyz_999'), false);
        });

        it('returns false when the path points to a directory', () => {
            assert.strictEqual(isFile(ATOM_DIR), false);
        });
    });

    // ── hasThecoreGenerators ──────────────────────────────────────────────────

    describe('hasThecoreGenerators', () => {
        it('detects a bare double-quoted gem line', () => {
            assert.strictEqual(hasThecoreGenerators('gem "thecore_generators", "~> 3.2"'), true);
        });

        it('detects a single-quoted gem line', () => {
            assert.strictEqual(hasThecoreGenerators("gem 'thecore_generators', '~> 3.2'"), true);
        });

        it('detects a gem line with no version constraint', () => {
            assert.strictEqual(hasThecoreGenerators('gem "thecore_generators"'), true);
        });

        it('detects the gem line inside a group block', () => {
            const gemfile = 'source "https://rubygems.org"\n\ngroup :development do\n  gem "thecore_generators", "~> 3.2"\nend\n';
            assert.strictEqual(hasThecoreGenerators(gemfile), true);
        });

        it('returns false when the gem is absent from the Gemfile', () => {
            assert.strictEqual(hasThecoreGenerators('source "https://rubygems.org"\ngem "rails"\n'), false);
        });

        it('returns false for an empty Gemfile', () => {
            assert.strictEqual(hasThecoreGenerators(''), false);
        });
    });

    // ── thecoreAtomsInLockfile ─────────────────────────────────────────────────

    describe('thecoreAtomsInLockfile', () => {
        // Shape of a real host Gemfile.lock: a private gem server section, rubygems.org, a
        // PATH section, and dependency lines (6-space indent) that must not count as resolved gems.
        const LOCK = [
            'PATH',
            '  remote: vendor/submodules/local_atom',
            '  specs:',
            '    local_atom (0.1.0)',
            '      rails (>= 8.1)',
            '',
            'GEM',
            '  remote: https://gems.example.com/',
            '  specs:',
            '    myapp (3.31.1)',
            '      thecore_backend_commons (~> 3.15)',
            '    spot_private_gem (1.2.0)',
            '    thecore_example_overrides (3.7.1)',
            '      thecore_dependency_only (~> 3.0)',
            '',
            'GEM',
            '  remote: https://rubygems.org/',
            '  specs:',
            '    model_driven_api (3.21.0)',
            '    rails (8.1.1)',
            '    thecore_backend_commons (3.16.0)',
            '    thecore_generators (3.19.0)',
            '    thecore_settings (3.1.0)',
            '',
            'PLATFORMS',
            '  ruby',
            '',
            'DEPENDENCIES',
            '  thecore_not_resolved',
            '',
        ].join('\n');

        it('lists resolved thecore_* gems, model_driven_api, private-server gems and submodule gems, sorted', () => {
            assert.deepStrictEqual(thecoreAtomsInLockfile(LOCK, ['local_atom']), [
                'local_atom',
                'model_driven_api',
                'myapp',
                'spot_private_gem',
                'thecore_backend_commons',
                'thecore_settings',
                'thecore_example_overrides',
            ]);
        });

        it('excludes thecore_generators (the generator itself, never a runtime dependency)', () => {
            assert.ok(!thecoreAtomsInLockfile(LOCK, ['thecore_generators']).includes('thecore_generators'));
        });

        it('ignores rubygems.org gems that are not Thecore ATOMs and dependency-only names', () => {
            const atoms = thecoreAtomsInLockfile(LOCK, []);
            assert.ok(!atoms.includes('rails'));
            assert.ok(!atoms.includes('thecore_dependency_only'));
            assert.ok(!atoms.includes('thecore_not_resolved'));
        });

        it('offers a submodule gem only when the lockfile resolves it', () => {
            assert.ok(!thecoreAtomsInLockfile(LOCK, ['unbundled_atom']).includes('unbundled_atom'));
        });

        it('returns an empty list for an empty lockfile', () => {
            assert.deepStrictEqual(thecoreAtomsInLockfile('', ['local_atom']), []);
        });
    });
});

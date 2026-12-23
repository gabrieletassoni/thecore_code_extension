'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const sinon = require('sinon');
const vscode = require('vscode');
const extension = require('../extension');
const manifest = require('../package.json');

const repo = (...parts) => path.join(__dirname, '..', ...parts);

describe('Extension', () => {
    let registeredCommands;

    beforeEach(() => {
        registeredCommands = [];
        sinon.stub(vscode.commands, 'registerCommand').callsFake((id) => {
            registeredCommands.push(id);
            return { dispose: () => {} };
        });
    });

    afterEach(() => sinon.restore());

    // ── activate ──────────────────────────────────────────────────────────────

    describe('activate', () => {
        const EXPECTED_COMMANDS = [
            'thecore.createApp',
            'thecore.createATOM',
            'thecore.addRootAction',
            'thecore.addMemberAction',
            'thecore.addCollectionAction',
            'thecore.addMigration',
            'thecore.addModel',
            'thecore.checkPractices',
        ];

        it('registers these commands and no other, the ones package.json declares', () => {
            extension.activate({ subscriptions: [] });

            const sorted = [...EXPECTED_COMMANDS].sort();
            const { commands, menus } = manifest.contributes;
            assert.deepStrictEqual([...registeredCommands].sort(), sorted);
            assert.deepStrictEqual(commands.map(c => c.command).sort(), sorted);
            assert.deepStrictEqual(menus['explorer/context'].map(m => m.command).sort(), sorted);
        });

        it('gives each command its module and the clicked folder', () => {
            const handlers = {};
            vscode.commands.registerCommand.restore();
            sinon.stub(vscode.commands, 'registerCommand').callsFake((id, handler) => { handlers[id] = handler; });
            extension.activate({ subscriptions: [] });

            for (const id of EXPECTED_COMMANDS) {
                const perform = sinon.stub(require(`../commands/${id.replace('thecore.', '')}`), 'perform');
                handlers[id]({ fsPath: '/clicked' });
                assert.strictEqual(perform.firstCall.args[0].folder, '/clicked', id);
                handlers[id]();
                assert.strictEqual(perform.secondCall.args[0].folder, null, id);
            }
        });

        it('pushes each registered command into context.subscriptions', () => {
            const context = { subscriptions: [] };
            extension.activate(context);
            assert.ok(context.subscriptions.length > 0, 'subscriptions should not be empty');
            assert.strictEqual(
                context.subscriptions.length,
                EXPECTED_COMMANDS.length,
                'one subscription per command'
            );
        });
    });

    // ── a thin front end ──────────────────────────────────────────────────────

    describe('repository', () => {
        it('has no templates and no devcontainer or release command of its own', () => {
            for (const gone of ['templates', 'commands/setupDevContainer.js', 'commands/releaseApp.js']) {
                assert.ok(!fs.existsSync(repo(gone)), `${gone} is back`);
            }
        });

        it('publishes to Open VSX and attaches the .vsix to the GitHub release', () => {
            const workflow = fs.readFileSync(repo('.github/workflows/main.yml'), 'utf8');
            assert.match(workflow, /artifacts: "\*\.vsix"/);
            assert.match(workflow, /ovsx publish \*\.vsix/);
            assert.doesNotMatch(workflow, /VSCE_PAT|vsce publish/);
        });
    });

    // ── deactivate ────────────────────────────────────────────────────────────

    describe('deactivate', () => {
        it('runs without throwing', () => {
            assert.doesNotThrow(() => extension.deactivate());
        });
    });
});

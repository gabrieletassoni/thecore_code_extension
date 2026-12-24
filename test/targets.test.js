'use strict';

const assert = require('assert');
const sinon = require('sinon');
const vscode = require('vscode');
const { perform } = require('../commands/addRootAction');
const { makeWorkspace, makeCtx, answerInputs, answerPicks } = require('./helpers/makeWorkspace');

// Which app or ATOM a generator command works on, and from which host app it runs.
describe('target of a generator command', () => {
    let ws, error;

    const setup = (options) => { ws = makeWorkspace(options); };
    const run = async (folder) => {
        const ctx = makeCtx(folder);
        await perform(ctx);
        return ctx;
    };

    beforeEach(() => {
        sinon.stub(vscode.window, 'showInformationMessage');
        error = sinon.stub(vscode.window, 'showErrorMessage');
        answerInputs('my_action');
    });
    afterEach(() => { sinon.restore(); ws.cleanup(); });

    it('asks which host app runs the generators when the Workspace has several', async () => {
        setup({ apps: ['one', 'two'], atoms: ['my_atom'] });
        const pick = answerPicks('apps/two');
        const ctx = await run(ws.path('atoms/my_atom'));
        assert.deepStrictEqual(pick.firstCall.args[0].map(item => item.label), ['apps/one', 'apps/two']);
        assert.strictEqual(ctx.exec.firstCall.args[1], ws.path('apps/two'));
        assert.ok(ctx.exec.firstCall.args[0].includes('--atom=my_atom'));
    });

    it('runs nothing when a pick is dismissed', async () => {
        setup({ apps: ['one', 'two'] });
        answerPicks(undefined);
        assert.ok(!(await run()).exec.called);
        assert.ok(!error.called);
    });

    it('asks when the clicked folder is in no repo, listing only apps and ATOMs', async () => {
        setup({ apps: ['one', 'worktrees/ticket-1'], atoms: ['a'] });
        ws.write('apps/.keep');
        ws.write('worktrees/atom-ticket/a.gemspec');
        ws.write('atoms/not-an-atom/README.md');
        const pick = answerPicks('worktrees/ticket-1');
        const ctx = await run(ws.path('apps'));
        assert.deepStrictEqual(pick.firstCall.args[0].map(item => item.label),
            ['apps/one', 'worktrees/ticket-1', 'atoms/a']);
        assert.strictEqual(ctx.exec.firstCall.args[1], ws.path('worktrees/ticket-1'));
    });

    it('doesn\'t ask when there is one app only', async () => {
        setup({ apps: ['one'] });
        assert.strictEqual((await run()).exec.firstCall.args[1], ws.path('apps/one'));
    });

    it('targets the ATOM, not its dummy app', async () => {
        setup({ apps: ['one'], atoms: ['a'] });
        const ctx = await run(ws.path('atoms/a/test/dummy/config'));
        assert.ok(ctx.exec.firstCall.args[0].includes('--atom=a'));
    });

    it('takes an ATOM whose gemspec has underscores for the folder\'s dashes', async () => {
        setup({ apps: ['one'] });
        ws.write('atoms/my-atom/my_atom.gemspec');
        assert.ok((await run(ws.path('atoms/my-atom'))).exec.firstCall.args[0].includes('--atom=my-atom'));
    });

    it('works when only the repo\'s own folder is open', async () => {
        setup({ apps: ['one'], atoms: ['a'] });
        ws.open(ws.path('atoms/a'));
        const ctx = await run();
        assert.ok(ctx.exec.firstCall.args[0].includes('--atom=a'));
        assert.strictEqual(ctx.exec.firstCall.args[1], ws.path('apps/one'));
    });

    it('works on a host app open outside any Workspace', async () => {
        setup({ marker: false });
        ws.write('config/application.rb');
        ws.write('Gemfile', 'gem "thecore_generators"\n');
        assert.strictEqual((await run(ws.path('config'))).exec.firstCall.args[1], ws.root);
    });

    for (const [title, options, folder, message] of [
        ['a folder of atoms/ without a gemspec', { apps: ['one'] }, 'atoms/x', 'not an ATOM'],
        ['an ATOM name the shell would interpret', { apps: ['one'], atoms: ['a$(x)'] }, 'atoms/a$(x)', 'folder name'],
        ['an ATOM in an app\'s vendor/submodules/', { apps: ['one'] }, 'apps/one/vendor/submodules/x/app', 'atoms/x'],
        ['an ATOM in the Workspace\'s vendor/submodules/', { apps: ['one'] }, 'vendor/submodules/x', 'atoms/x'],
        ['a folder of apps/ that is no Rails app', { atoms: ['a'] }, 'apps/x', 'not a host app'],
        ['an ATOM in a Workspace without host apps', { atoms: ['a'] }, 'atoms/a', 'none in apps/'],
        ['an empty Workspace', {}, '', 'No host app or ATOM here'],
        ['a folder that is no Workspace', { marker: false }, '', 'No host app or ATOM here'],
    ]) {
        it(`refuses ${title}`, async () => {
            setup(options);
            const ctx = await run(ws.path(folder));
            assert.ok(!ctx.exec.called);
            assert.ok(error.firstCall.args[0].includes(message), error.firstCall.args[0]);
        });
    }

    it('refuses a folder under vendor/submodules/ of a host app open outside any Workspace', async () => {
        setup({ marker: false });
        ws.write('config/application.rb');
        ws.write('Gemfile', 'gem "thecore_generators"\n');
        const ctx = await run(ws.path('vendor/submodules/x/lib'));
        assert.ok(!ctx.exec.called);
        assert.ok(error.firstCall.args[0].includes('vendor/submodules/x'), error.firstCall.args[0]);
        assert.ok(error.firstCall.args[0].includes('atoms/'), error.firstCall.args[0]);
    });

    it('refuses when no folder is open', async () => {
        setup({});
        ws.open();
        await run();
        assert.ok(error.firstCall.args[0].includes('No host app or ATOM here'));
    });
});

'use strict';

const assert = require('assert');
const fs = require('fs');
const sinon = require('sinon');
const vscode = require('vscode');
const { makeWorkspace, makeCtx, answerInputs, answerPicks } = require('./helpers/makeWorkspace');

// The commands over one `rails g` generator: each runs it, in the app or ATOM picked, with the
// arguments collected.
const COMMANDS = [
    { file: 'addModel', inputs: ['MyModel', 'name:string age:integer'], call: 'model MyModel name:string age:integer' },
    { file: 'addMigration', inputs: ['AddNameToUsers', ''], call: 'migration AddNameToUsers' },
    { file: 'addRootAction', inputs: ['my_action'], call: 'thecore:root_action my_action', folder: 'root_actions' },
    { file: 'addMemberAction', inputs: ['my_action'], call: 'thecore:member_action my_action', folder: 'member_actions' },
    { file: 'addCollectionAction', inputs: ['my_action'], call: 'thecore:collection_action my_action', folder: 'collection_actions' },
];

for (const { file, inputs, call, folder } of COMMANDS) {
    describe(`commands/${file}`, () => {
        const { perform } = require(`../commands/${file}`);
        let ws, info, error;

        beforeEach(() => {
            ws = makeWorkspace({ apps: ['shop'], atoms: ['my_atom'] });
            info = sinon.stub(vscode.window, 'showInformationMessage');
            error = sinon.stub(vscode.window, 'showErrorMessage');
        });
        afterEach(() => { sinon.restore(); ws.cleanup(); });

        it('runs the generator in the clicked app', async () => {
            const ctx = makeCtx(ws.path('apps/shop/config'));
            answerInputs(...inputs);
            await perform(ctx);
            assert.deepStrictEqual(ctx.exec.args, [
                [`bundle install && rails g ${call} --non-interactive`, ws.path('apps/shop')],
            ]);
            assert.ok(info.calledOnce);
        });

        it('runs the generator for the clicked ATOM, from the host app', async () => {
            const ctx = makeCtx(ws.path('atoms/my_atom/app/models'));
            answerInputs(...inputs);
            await perform(ctx);
            assert.deepStrictEqual(ctx.exec.args, [
                [`bundle install && rails g ${call} --atom=my_atom --non-interactive`, ws.path('apps/shop')],
            ]);
        });

        it('asks which app or ATOM from the Command Palette', async () => {
            const ctx = makeCtx();
            const pick = answerPicks('atoms/my_atom');
            answerInputs(...inputs);
            await perform(ctx);
            assert.deepStrictEqual(pick.firstCall.args[0].map(item => item.label), ['apps/shop', 'atoms/my_atom']);
            assert.ok(ctx.exec.firstCall.args[0].includes(`${call} --atom=my_atom`));
        });

        it('runs nothing when any prompt is dismissed', async () => {
            for (let i = 0; i < inputs.length; i++) {
                const ctx = makeCtx(ws.path('apps/shop'));
                const box = answerInputs(...inputs.slice(0, i), undefined);
                await perform(ctx);
                assert.ok(!ctx.exec.called);
                box.restore();
            }
            assert.ok(!error.called && !info.called);
        });

        it('shows why the generator failed', async () => {
            const ctx = makeCtx(ws.path('apps/shop'));
            ctx.exec.rejects(new Error('Command failed: rails g\nsome trace\nNo ATOM named x\n'));
            answerInputs(...inputs);
            await perform(ctx);
            assert.ok(error.calledOnce && !info.called);
            assert.ok(error.firstCall.args[0].endsWith('No ATOM named x'));
        });

        it('accepts valid names only', async () => {
            const box = answerInputs(...inputs);
            await perform(makeCtx(ws.path('apps/shop')));
            const { validateInput } = box.firstCall.args[0];
            assert.ok(!validateInput(inputs[0]));
            for (const bad of ['', 'with space', 'x"; rm', '$(x)', folder ? 'Pascal' : 'snake_case']) {
                assert.ok(validateInput(bad), `${bad} should be refused`);
            }
        });

        if (folder) {
            for (const [clicked, existing] of [['apps/shop', 'apps/shop/config'], ['atoms/my_atom', 'atoms/my_atom/lib']]) {
                it(`refuses an action that already exists in ${clicked}`, async () => {
                    ws.write(`${existing}/${folder}/my_action.rb`);
                    const ctx = makeCtx(ws.path(clicked));
                    answerInputs(...inputs);
                    await perform(ctx);
                    assert.ok(!ctx.exec.called);
                    assert.ok(error.firstCall.args[0].includes('already exists'));
                });
            }
        } else {
            it('accepts valid column definitions only', async () => {
                const box = answerInputs(...inputs);
                await perform(makeCtx(ws.path('apps/shop')));
                const { validateInput } = box.secondCall.args[0];
                assert.ok(!validateInput('') && !validateInput('name:string user:references'));
                for (const bad of ['name', 'a:b; rm', '$(x):y', 'a:b "c:d"']) assert.ok(validateInput(bad), bad);
            });
        }
    });
}

describe('thecore_generators missing from the app\'s Gemfile', () => {
    const { perform } = require('../commands/addRootAction');
    const PLAIN = 'gem "rails"\ngroup :development do\n  gem "web-console"\nend\n';
    let ws;

    beforeEach(() => {
        ws = makeWorkspace({ apps: ['shop'], gemfile: PLAIN });
        sinon.stub(vscode.window, 'showInformationMessage');
    });
    afterEach(() => { sinon.restore(); ws.cleanup(); });

    it('stops, touching nothing, when the warning is dismissed', async () => {
        const ctx = makeCtx(ws.path('apps/shop'));
        sinon.stub(vscode.window, 'showWarningMessage').resolves(undefined);
        const box = answerInputs('my_action');
        await perform(ctx);
        assert.ok(!ctx.exec.called && !box.called);
        assert.strictEqual(fs.readFileSync(ws.path('apps/shop/Gemfile'), 'utf8'), PLAIN);
    });

    it('adds it to the development group and goes on when confirmed', async () => {
        const ctx = makeCtx(ws.path('apps/shop'));
        sinon.stub(vscode.window, 'showWarningMessage').resolves('Add & Bundle Install');
        answerInputs('my_action');
        await perform(ctx);
        // ~> 3.24: the first version that finds ATOMs in the Workspace's atoms/.
        assert.strictEqual(fs.readFileSync(ws.path('apps/shop/Gemfile'), 'utf8'),
            'gem "rails"\ngroup :development do\n  gem "web-console"\n  gem "thecore_generators", "~> 3.24"\nend\n');
        assert.deepStrictEqual(ctx.exec.args.map(args => args[0]), [
            'bundle install',
            'bundle install && rails g thecore:root_action my_action --non-interactive',
        ]);
    });

    for (const [title, gemfile] of [
        ['has no development group', 'gem "rails"\n'],
        ['has no newline at the end', 'gem "rails"'],
        ['has only a group shared with test', 'group :development, :test do\n  gem "debug"\nend\n'],
    ]) {
        it(`adds a development group of its own when the Gemfile ${title}`, async () => {
            ws.write('apps/shop/Gemfile', gemfile);
            sinon.stub(vscode.window, 'showWarningMessage').resolves('Add & Bundle Install');
            answerInputs('my_action');
            await perform(makeCtx(ws.path('apps/shop')));
            assert.strictEqual(fs.readFileSync(ws.path('apps/shop/Gemfile'), 'utf8'),
                `${gemfile.trimEnd()}\n\ngroup :development do\n  gem "thecore_generators", "~> 3.24"\nend\n`);
        });
    }
});

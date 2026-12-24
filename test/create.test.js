'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const sinon = require('sinon');
const vscode = require('vscode');
const { makeWorkspace, makeCtx, answerInputs, answerPicks } = require('./helpers/makeWorkspace');

const WORKSPACE_FORGE = 'The Workspace\'s forge';

for (const { file, command } of [
    { file: 'createApp', command: 'add-app' },
    { file: 'createATOM', command: 'add-atom' },
]) {
    describe(`commands/${file}`, () => {
        const { perform } = require(`../commands/${file}`);
        const PATH = process.env.PATH;
        let ws, info, error;

        beforeEach(() => {
            ws = makeWorkspace({ apps: ['shop'] });
            // The dev image's tool, on PATH.
            fs.chmodSync(ws.write('bin/thecore-workspace', '#!/bin/sh\necho 3.0.0.0\n'), 0o755);
            process.env.PATH = `${ws.path('bin')}${path.delimiter}${PATH}`;
            info = sinon.stub(vscode.window, 'showInformationMessage');
            error = sinon.stub(vscode.window, 'showErrorMessage');
        });
        afterEach(() => { process.env.PATH = PATH; sinon.restore(); ws.cleanup(); });

        for (const [title, pick, inputs, flags] of [
            ['the Workspace\'s forge', WORKSPACE_FORGE, ['new_one'], ''],
            ['GitHub', 'GitHub', ['new_one', ''], ' --forge github'],
            ['GitLab and a group', 'GitLab', ['new_one', 'team/apps'], ' --forge gitlab --owner team/apps'],
            ['GitLab and a group\'s URL', 'GitLab', ['new_one', 'https://git.example.com/team'],
                ' --forge gitlab --owner https://git.example.com/team'],
        ]) {
            it(`runs thecore-workspace ${command} --new for ${title}`, async () => {
                const ctx = makeCtx();
                answerPicks(pick);
                answerInputs(...inputs);
                await perform(ctx);
                assert.deepStrictEqual(ctx.exec.args, [[`thecore-workspace ${command} --new new_one${flags}`, ws.root]]);
                assert.ok(info.calledOnce && !error.called);
            });
        }

        it('runs in the Workspace of the clicked folder', async () => {
            const ctx = makeCtx(ws.path('apps/shop'));
            answerPicks(WORKSPACE_FORGE);
            answerInputs('new_one');
            await perform(ctx);
            assert.strictEqual(ctx.exec.firstCall.args[1], ws.root);
        });

        it('runs nothing when a prompt is dismissed', async () => {
            for (const [pick, inputs] of [
                [undefined, [undefined]], [undefined, ['new_one']], ['GitHub', ['new_one', undefined]],
            ]) {
                const ctx = makeCtx();
                const stubs = [answerPicks(pick), answerInputs(...inputs)];
                await perform(ctx);
                assert.ok(!ctx.exec.called);
                stubs.forEach(stub => stub.restore());
            }
            assert.ok(!info.called && !error.called);
        });

        it('accepts valid names and owners only', async () => {
            answerPicks('GitHub');
            const box = answerInputs('new_one', '');
            await perform(makeCtx());
            const [name, owner] = box.args.map(([options]) => options.validateInput);
            assert.ok(!name('my-app_2'));
            for (const bad of ['', 'My App', '2x', '-x', 'a;b', '$(x)']) assert.ok(name(bad), bad);
            assert.ok(!owner('') && !owner('team/sub.group'));
            for (const bad of ['-x', 'a b', 'a;b', '$(x)', '`x`']) assert.ok(owner(bad), bad);
        });

        it('says which server a plain owner is on', async () => {
            for (const [forge, server] of [['GitHub', 'GitHub'], ['GitLab', 'the Workspace\'s own GitLab server']]) {
                const stubs = [answerPicks(forge), answerInputs('new_one', '')];
                await perform(makeCtx());
                assert.ok(stubs[1].secondCall.args[0].prompt.includes(server), forge);
                stubs.forEach(stub => stub.restore());
            }
        });

        it('shows the tool\'s error', async () => {
            const ctx = makeCtx();
            ctx.exec.rejects(new Error('Command failed: thecore-workspace\nthecore-workspace: gh is not logged in\n'));
            answerPicks('GitHub');
            answerInputs('new_one', '');
            await perform(ctx);
            assert.ok(error.firstCall.args[0].includes('gh is not logged in'));
            assert.ok(!info.called);
        });

        it('refuses outside a Workspace, before asking anything', async () => {
            fs.rmSync(ws.path('WORKSPACE.md'));
            const box = answerInputs();
            const ctx = makeCtx();
            await perform(ctx);
            assert.ok(!ctx.exec.called && !box.called);
            assert.ok(error.firstCall.args[0].includes('WORKSPACE.md'));
        });

        it('says to open the devcontainer when thecore-workspace is missing', async () => {
            fs.rmSync(ws.path('bin/thecore-workspace'));
            process.env.PATH = '/usr/bin:/bin';
            const ctx = makeCtx();
            await perform(ctx);
            assert.ok(!ctx.exec.called);
            assert.ok(error.firstCall.args[0].includes('devcontainer'));
        });
    });
}

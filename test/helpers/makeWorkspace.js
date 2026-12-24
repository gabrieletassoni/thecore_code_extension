'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const sinon = require('sinon');
const vscode = require('vscode');
const { ExecutionContext } = require('../../libs/executionContext');

const GEMFILE = 'source "https://rubygems.org"\ngem "thecore_generators", "~> 3.24", group: :development\n';

/**
 * A Thecore Workspace on disk, opened in the mocked VS Code: WORKSPACE.md, the host apps given
 * under apps/ (or `worktrees/x`) and the ATOMs under atoms/. Undo it with `cleanup()`.
 */
function makeWorkspace({ apps = [], atoms = [], gemfile = GEMFILE, marker = true } = {}) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'thecore_ws_'));
    const write = (file, content = '') => {
        const target = path.join(root, file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, content);
        return target;
    };

    if (marker) write('WORKSPACE.md', '# WORKSPACE\n');
    for (const app of apps) {
        const dir = app.includes('/') ? app : `apps/${app}`;
        write(`${dir}/config/application.rb`);
        write(`${dir}/Gemfile`, gemfile);
    }
    for (const atom of atoms) {
        write(`atoms/${atom}/${atom}.gemspec`);
        write(`atoms/${atom}/app/models/thing.rb`);
        // Every ATOM has a Rails app of its own, which is never a target.
        write(`atoms/${atom}/test/dummy/config/application.rb`);
        write(`atoms/${atom}/test/dummy/Gemfile`);
    }

    const opened = vscode.workspace.workspaceFolders;
    const open = (...dirs) => {
        vscode.workspace.workspaceFolders = dirs.map(dir => ({ uri: { fsPath: dir } }));
    };
    open(root);

    return {
        root,
        write,
        open,
        path: (...parts) => path.join(root, ...parts),
        cleanup() {
            vscode.workspace.workspaceFolders = opened;
            fs.rmSync(root, { recursive: true, force: true });
        },
    };
}

// A command invocation with its shell stubbed: `folder` is the right-clicked one, if any.
function makeCtx(folder) {
    const ctx = new ExecutionContext('Thecore: test', folder ? { fsPath: folder } : undefined);
    sinon.stub(ctx, 'exec').resolves('done');
    sinon.stub(ctx, 'execAllowNonZero').resolves('');
    sinon.spy(ctx, 'log');
    return ctx;
}

// Answers the prompts in order (undefined dismisses one); returns the stub.
function answerInputs(...answers) {
    const stub = sinon.stub(vscode.window, 'showInputBox');
    answers.forEach((answer, i) => stub.onCall(i).resolves(answer));
    return stub;
}

// Picks, by label, one item per QuickPick shown (undefined dismisses it); returns the stub.
function answerPicks(...labels) {
    const stub = sinon.stub(vscode.window, 'showQuickPick');
    labels.forEach((label, i) => stub.onCall(i).callsFake(async items => items.find(item => item.label === label)));
    return stub;
}

module.exports = { makeWorkspace, makeCtx, answerInputs, answerPicks };

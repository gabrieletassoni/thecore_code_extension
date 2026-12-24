'use strict';

const fs = require('fs');
const path = require('path');
const vscode = require('vscode');
const { hasGemspec, isFile } = require('./check');

// The Thecore Workspace layout, as thecore-workspace and thecore_generators know it: the root
// holds WORKSPACE.md, host apps live in apps/ (ticket worktrees in worktrees/), ATOMs in atoms/.
const MARKER = 'WORKSPACE.md';
// What the generators' `--atom=NAME` accepts; it also keeps the name safe in a shell command.
const PLAIN_ATOM_NAME = /^[a-zA-Z0-9][\w.-]*$/;

// A repo the generators can write in: a host app or an ATOM.
class Target {
    constructor({ kind, dir, label, workspaceRoot }) {
        this.kind = kind;
        this.dir = dir;
        this.name = path.basename(dir);
        this.label = label;
        this.workspaceRoot = workspaceRoot;
    }

    get isAtom() { return this.kind === 'atom'; }

    // The generators' option that names an ATOM, ready to append to a command.
    get atomFlag() { return this.isAtom ? ` --atom=${this.name}` : ''; }

    // Host app actions live under config/, never lib/ (docs/adr/0001-main-app-actions-live-in-config.md).
    actionFile(kind, name) {
        return path.join(this.dir, this.isAtom ? 'lib' : 'config', `${kind}s`, `${name}.rb`);
    }
}

function openFolders() {
    return (vscode.workspace.workspaceFolders || []).map(folder => folder.uri.fsPath);
}

// The nearest folder holding WORKSPACE.md, from `dir` up, or null.
function workspaceRootOf(dir) {
    let current = path.resolve(dir);
    for (;;) {
        if (isFile(path.join(current, MARKER))) return current;
        const parent = path.dirname(current);
        if (parent === current) return null;
        current = parent;
    }
}

const isRailsApp = (dir) =>
    isFile(path.join(dir, 'config', 'application.rb')) && isFile(path.join(dir, 'Gemfile'));

// Each kind of repo: why the one at `dir` can't be a Target, or null when it can.
const REFUSALS = {
    app: (dir) => isRailsApp(dir) ? null : 'is not a host app: no config/application.rb and Gemfile in it.',
    atom(dir, name) {
        if (!hasGemspec(dir, name)) return `is not an ATOM: no ${name}.gemspec in it.`;
        if (PLAIN_ATOM_NAME.test(name)) return null;
        return 'has a folder name the generators don\'t accept: only letters, digits, _, . and -, starting with a letter or digit.';
    },
};

// The Workspace's folders of repos, and the kind each holds.
const REPO_FOLDERS = { apps: 'app', worktrees: 'app', atoms: 'atom' };

// { target } or { refusal } for one repo of the Workspace.
function repoAt(workspaceRoot, folder, name) {
    const kind = REPO_FOLDERS[folder];
    const dir = path.join(workspaceRoot, folder, name);
    const label = `${folder}/${name}`;
    const reason = REFUSALS[kind](dir, name);
    return reason ? { refusal: `${label} ${reason}` } : { target: new Target({ kind, dir, label, workspaceRoot }) };
}

function reposIn(workspaceRoot, folder) {
    const dir = path.join(workspaceRoot, folder);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).sort().map(name => repoAt(workspaceRoot, folder, name).target).filter(Boolean);
}

// Every repo of one kind, in the order of REPO_FOLDERS.
function reposOf(kind, workspaceRoot) {
    return Object.keys(REPO_FOLDERS)
        .filter(folder => REPO_FOLDERS[folder] === kind)
        .flatMap(folder => reposIn(workspaceRoot, folder));
}

// The host apps of a Workspace: apps/, then the app checkouts in worktrees/.
const hostApps = (workspaceRoot) => reposOf('app', workspaceRoot);

// The ATOM checkouts of before the Workspace are no Target. Refused, or a command on one would
// silently work on the host app around it.
function refuseSubmodule(root, dir) {
    const match = path.relative(root, dir).split(path.sep).join('/').match(/^(?:.*\/)?vendor\/submodules\/([^/]+)/);
    if (match) {
        throw new Error(`${match[0]} is not a target: ATOMs are worked on in the Workspace's atoms/, ` +
            `so use atoms/${match[1]} (\`thecore-workspace add-atom\` adds it).`);
    }
}

// The targets `dir` stands for: the one repo it is in; every repo of the Workspace when it is
// elsewhere in it; outside a Workspace, the open folder it is in when that is a host app. Throws
// when it is in a Workspace repo that is neither a host app nor an ATOM, or in vendor/submodules/<x>.
function targetsAt(dir) {
    const workspaceRoot = workspaceRootOf(dir);
    if (!workspaceRoot) {
        const app = openFolders().find(open => isInside(dir, open) && isRailsApp(open));
        if (!app) return [];
        refuseSubmodule(app, dir);
        return [new Target({ kind: 'app', dir: app, label: path.basename(app), workspaceRoot: null })];
    }

    refuseSubmodule(workspaceRoot, dir);
    const [folder, name] = path.relative(workspaceRoot, dir).split(path.sep);
    if (name && Object.keys(REPO_FOLDERS).includes(folder)) {
        const { target, refusal } = repoAt(workspaceRoot, folder, name);
        if (refusal) throw new Error(refusal);
        return [target];
    }
    return [...hostApps(workspaceRoot), ...reposOf('atom', workspaceRoot)];
}

function isInside(dir, parent) {
    const relative = path.relative(parent, dir);
    return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

// The targets of an invocation: from the clicked folder, else from the open folders.
function targets(folder) {
    const found = (folder ? [folder] : openFolders()).flatMap(targetsAt);
    return found.filter((target, i) => found.findIndex(other => other.dir === target.dir) === i);
}

module.exports = { openFolders, workspaceRootOf, hostApps, targets };

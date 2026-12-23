'use strict';

const fs = require('fs');
const path = require('path');
const vscode = require('vscode');
const { hasGemspec, isFile } = require('./check');

// The Thecore Workspace layout, as thecore-workspace and thecore_generators know it: the root
// holds WORKSPACE.md, host apps live in apps/ (ticket worktrees in worktrees/), ATOMs in atoms/.
const MARKER = 'WORKSPACE.md';
const APP_FOLDERS = ['apps', 'worktrees'];
const ATOMS_FOLDER = 'atoms';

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

function repoAt(workspaceRoot, folder, name) {
    const dir = path.join(workspaceRoot, folder, name);
    const label = `${folder}/${name}`;
    if (folder === ATOMS_FOLDER) {
        return PLAIN_ATOM_NAME.test(name) && hasGemspec(dir, name)
            ? new Target({ kind: 'atom', dir, label, workspaceRoot })
            : null;
    }
    return isRailsApp(dir) ? new Target({ kind: 'app', dir, label, workspaceRoot }) : null;
}

function reposIn(workspaceRoot, folder) {
    const dir = path.join(workspaceRoot, folder);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).sort().map(name => repoAt(workspaceRoot, folder, name)).filter(Boolean);
}

// The host apps of a Workspace: apps/, then the app checkouts in worktrees/.
function hostApps(workspaceRoot) {
    return APP_FOLDERS.flatMap(folder => reposIn(workspaceRoot, folder));
}

// The targets `dir` stands for: the one repo it is in; every repo of the Workspace when it is
// elsewhere in it; outside a Workspace, the open folder it is in when that is a host app. Throws
// when it is in a Workspace repo that is neither a host app nor an ATOM.
function targetsAt(dir) {
    const workspaceRoot = workspaceRootOf(dir);
    if (!workspaceRoot) {
        const app = openFolders().find(open => isInside(dir, open) && isRailsApp(open));
        return app ? [new Target({ kind: 'app', dir: app, label: path.basename(app), workspaceRoot: null })] : [];
    }

    const [folder, name] = path.relative(workspaceRoot, dir).split(path.sep);
    if (name && [...APP_FOLDERS, ATOMS_FOLDER].includes(folder)) {
        const target = repoAt(workspaceRoot, folder, name);
        if (target) return [target];
        throw new Error(folder === ATOMS_FOLDER
            ? `${folder}/${name} is not an ATOM: no ${name}.gemspec in it.`
            : `${folder}/${name} is not a host app: no config/application.rb and Gemfile in it.`);
    }
    return [...hostApps(workspaceRoot), ...reposIn(workspaceRoot, ATOMS_FOLDER)];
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

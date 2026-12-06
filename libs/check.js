'use strict';

const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function workspaceExixtence() {
    return vscode.workspace.workspaceFolders !== undefined;
}

function workspaceEmptiness() {
    return vscode.workspace.workspaceFolders.length <= 1;
}

function rubyOnRailsAppValidity(_hideErrorMessage = false) {
    const workspaceRoot = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const dirNames = ['app', 'bin', 'config', 'db', 'lib', 'log', 'public', 'storage', 'test', 'tmp', 'vendor'];
    const allExist = dirNames.every(d => fs.existsSync(path.join(workspaceRoot, d)));
    if (!allExist) return false;
    const dirsObject = { workspaceRoot };
    dirNames.forEach(d => { dirsObject[`${d}Dir`] = path.join(workspaceRoot, d); });
    return dirsObject;
}

function fileExistence(filePath) {
    return fs.existsSync(filePath);
}

function commandExistence(command) {
    try {
        execSync(`${command} --version`, { encoding: 'utf8', stdio: 'pipe' });
        return true;
    } catch {
        return false;
    }
}

const isPascalCase = (word) => {
    if (typeof word !== 'string') return 'It must be a string.';
    return /^[A-Z][A-Za-z]*$/.test(word);
};

const hasGemspec = (atomDir, atomName) => {
    const atomGemspec = path.join(atomDir, `${atomName}.gemspec`);
    const variantName = atomName.replace(/-/g, '_');
    const atomGemspecVariant = path.join(atomDir, `${variantName}.gemspec`);
    if (fs.existsSync(atomGemspec)) return atomGemspec;
    if (fs.existsSync(atomGemspecVariant)) return atomGemspecVariant;
    return false;
};

const isDir = (dirPath) => {
    return fs.existsSync(dirPath) && fs.lstatSync(dirPath).isDirectory();
};

const isFile = (filePath) => {
    return fs.existsSync(filePath) && fs.lstatSync(filePath).isFile();
};

// Tolerant of quote style ('/"), version constraint presence/absence, and whether the gem
// line sits inside a `group` block or is bare — a full Ruby/Bundler parse is overkill for
// detecting "is this gem mentioned at all in the Gemfile".
const hasThecoreGenerators = (gemfileContent) => /gem\s+['"]thecore_generators['"]/.test(gemfileContent);

// The Thecore ATOMs a host app bundles, as `thecore:atom --with` accepts them (thecore_generators
// 3.19.0 validates each name against the host's Gemfile.lock): every gem the lockfile *resolves*
// (a 4-space `name (version)` line under a `specs:` block; 6-space lines are dependencies, and the
// DEPENDENCIES section lists requested, not resolved, gems) that is
//   - a base Thecore gem: `thecore_*` or `model_driven_api`,
//   - served by a private gem server (a GEM section whose remote is not rubygems.org), or
//   - the gem of a checkout under vendor/submodules/ (`submoduleGemNames`, from its gemspec).
// `thecore_generators` is the generator itself, a development tool, never an ATOM to depend on.
const RUBYGEMS_REMOTE = /^https?:\/\/rubygems\.org\/?$/;
const thecoreAtomsInLockfile = (lockContent, submoduleGemNames = []) => {
    const submodules = new Set(submoduleGemNames);
    const atoms = new Set();
    let section = null;
    let remote = null;
    for (const line of (lockContent || '').split(/\r?\n/)) {
        if (/^[A-Z]/.test(line)) { section = line.trim(); remote = null; continue; }
        const remoteMatch = line.match(/^ {2}remote: (.+)$/);
        if (remoteMatch) { remote = remoteMatch[1].trim(); continue; }
        const spec = line.match(/^ {4}([A-Za-z0-9_.-]+) \(/);
        if (!spec || !['GEM', 'PATH', 'GIT'].includes(section)) continue;
        const name = spec[1];
        if (name === 'thecore_generators') continue;
        const privateServer = section === 'GEM' && remote && !RUBYGEMS_REMOTE.test(remote);
        if (/^thecore_/.test(name) || name === 'model_driven_api' || privateServer || submodules.has(name)) {
            atoms.add(name);
        }
    }
    return [...atoms].sort();
};

module.exports = {
    workspaceExixtence,
    rubyOnRailsAppValidity,
    fileExistence,
    workspaceEmptiness,
    commandExistence,
    isPascalCase,
    hasGemspec,
    isDir,
    isFile,
    hasThecoreGenerators,
    thecoreAtomsInLockfile,
};

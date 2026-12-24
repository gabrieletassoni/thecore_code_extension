'use strict';

const { hostApps, targets } = require('./workspaceContext');
const { ensureThecoreGenerators } = require('./thecoreGeneratorsGuard');

// The only choice, or the one the user picks; null when dismissed.
async function choose(runner, choices, placeHolder) {
    if (choices.length === 1) return choices[0];
    return runner.pick({ placeHolder, items: choices.map(choice => ({ label: choice.label, value: choice })) });
}

/**
 * Where thecore_generators writes and where it runs: the app or ATOM chosen (the clicked folder's,
 * else picked from the Workspace), and the host app whose bundle runs the generators. For an ATOM
 * that is any host app of the Workspace, with `--atom=NAME`: an ATOM's own bundle doesn't have them.
 *
 * @returns {Promise<{target, appDir: string, atomFlag: string}|null>} null when the user stopped
 */
async function chooseTarget(ctx, runner) {
    const found = targets(ctx.folder);
    if (found.length === 0) {
        throw new Error('No host app or ATOM here: open a Thecore Workspace with a repo in apps/ or atoms/, or a host app.');
    }

    const target = await choose(runner, found, 'The app or ATOM to work on');
    if (!target) return null;

    let app = target;
    if (target.isAtom) {
        const apps = hostApps(target.workspaceRoot);
        if (apps.length === 0) {
            throw new Error(`The generators of ${target.label} run from a host app, and this Workspace has none in apps/.`);
        }
        app = await choose(runner, apps, `The host app to run the generators from, for ${target.label}`);
        if (!app) return null;
    }

    ctx.log(`🔍 Target: ${target.label}${target.isAtom ? `, generators run from ${app.label}` : ''}`);
    if (!(await ensureThecoreGenerators(ctx, app.dir))) return null;
    return { target, appDir: app.dir, atomFlag: target.isAtom ? ` --atom=${target.name}` : '' };
}

module.exports = { chooseTarget };

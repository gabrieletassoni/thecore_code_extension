'use strict';

const { CommandRunner } = require('./commandRunner');
const { commandExistence } = require('./check');
const { reasonOf } = require('./os');
const { openFolders, workspaceRootOf } = require('./workspaceContext');

// thecore-workspace's own rule for a new repo's name, checked while typing.
const NAME = /^[a-z][a-z0-9_-]*$/;
// An account, a (sub)group path or its URL.
const OWNER = /^\w[\w.:/-]*$/;

/**
 * Create App / Create ATOM: ask for the name and the forge, then run
 * `thecore-workspace <command> --new` in the Workspace. Everything else is the tool's.
 */
function createCommand({ command, what }) {
    return async function perform(ctx) {
        ctx.show();
        try {
            const dir = [ctx.folder, ...openFolders()].filter(Boolean).map(workspaceRootOf).find(Boolean);
            if (!dir) {
                throw new Error('no Thecore Workspace is open (no WORKSPACE.md). Start one with `thecore-workspace new`.');
            }
            if (!commandExistence('thecore-workspace')) {
                throw new Error('thecore-workspace is not available: open the Workspace in its devcontainer.');
            }

            const runner = new CommandRunner();
            const name = await runner.input({
                prompt: `Name of the new ${what}: its folder, its repo${what === 'ATOM' ? ' and its gem' : ''}.`,
                validate: (v) => NAME.test(v || '') ? null : '❌ Lowercase letters, digits, - and _, starting with a letter.',
            });
            if (!name) return;

            const forge = await runner.pick({
                placeHolder: 'The forge the new repo goes to',
                items: [
                    { label: 'The Workspace\'s forge', description: 'from WORKSPACE.md or the Workspace\'s own repo', value: '' },
                    { label: 'GitHub', value: 'github' },
                    { label: 'GitLab', value: 'gitlab' },
                ],
            });
            if (forge === null) return;

            let flags = '';
            if (forge) {
                const owner = await runner.input({
                    prompt: 'Account or group (or its URL) the repo goes under. Empty: the Workspace\'s own on this forge.',
                    validate: (v) => !v || OWNER.test(v) ? null : '❌ An account, a group path or its URL.',
                    optional: true,
                });
                if (owner === null) return;
                flags = ` --forge ${forge}${owner ? ` --owner ${owner}` : ''}`;
            }

            await ctx.exec(`thecore-workspace ${command} --new ${name}${flags}`, dir);
            ctx.succeed(`The ${what} ${name} has been created: the next steps are in the output.`);
        } catch (error) {
            ctx.fail(`The ${what} was not created: ${reasonOf(error)}`);
        }
    };
}

module.exports = { createCommand };

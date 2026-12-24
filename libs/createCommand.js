'use strict';

const { CommandRunner } = require('./commandRunner');
const { commandExistence } = require('./check');
const { reasonOf } = require('./os');
const { openFolders, workspaceRootOf } = require('./workspaceContext');

// thecore-workspace's own rule for a new repo's name, checked while typing.
const NAME = /^[a-z][a-z0-9_-]*$/;
// An account, a (sub)group path or its URL.
const OWNER = /^\w[\w.:/-]*$/;

// What the owner prompt says: where thecore-workspace looks for a plain account or group.
const OWNER_PROMPTS = {
    github: 'GitHub account or organisation (or its URL) the repo goes under. ' +
        'Empty: the Workspace\'s own, when the Workspace is on GitHub.',
    gitlab: 'GitLab group the repo goes under: on the Workspace\'s own GitLab server ($GITLAB_HOST or gitlab.com when ' +
        'the Workspace is not on GitLab), or its URL for another server. ' +
        'Empty: the Workspace\'s own group, when the Workspace is on GitLab.',
};

/**
 * Create App / Create ATOM: ask for the name and the forge, then run
 * `thecore-workspace <command> --new` in the Workspace. Everything else is the tool's.
 * `what` names the new repo in messages, `nameHint` says what its name is used for.
 */
function createCommand({ command, what, nameHint }) {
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
                prompt: `Name of the new ${what}: ${nameHint}.`,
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
                    prompt: OWNER_PROMPTS[forge],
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

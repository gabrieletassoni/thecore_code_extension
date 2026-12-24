'use strict';

const fs = require('fs');
const { CommandRunner } = require('./commandRunner');
const { chooseTarget } = require('./generatorTarget');
const { reasonOf } = require('./os');
const { isPascalCase } = require('./check');

const DEFINITION = /^\w+:\w+(\s+\w+:\w+)*\s*$/;

/**
 * A command over one `rails g` generator: pick the target, collect the inputs, run the generator.
 * `what` names it in messages; `collect(runner, target)` returns { name, args } or null to stop.
 *
 * `--non-interactive`: there is no terminal behind ctx.exec, so a prompt would hang. `--atom=NAME`
 * rather than the current folder: plain `rails` moves to the app's root before it generates.
 */
function generatorCommand({ what, collect }) {
    return async function perform(ctx) {
        ctx.show();
        try {
            const runner = new CommandRunner();
            const chosen = await chooseTarget(ctx, runner);
            if (!chosen) return;

            const collected = await collect(runner, chosen.target);
            if (!collected) return;

            await ctx.exec(
                `bundle install && rails g ${collected.args}${chosen.target.atomFlag} --non-interactive`,
                chosen.appDir,
            );
            ctx.succeed(`The ${what} ${collected.name} has been added to ${chosen.target.label}.`);
        } catch (error) {
            ctx.fail(`The ${what} was not added: ${reasonOf(error)}`);
        }
    };
}

// `rails g model|migration`, which thecore_generators hooks (config.app_generators.orm :thecore).
function recordCommand(generator) {
    return generatorCommand({
        what: generator,
        async collect(runner) {
            const name = await runner.input({
                prompt: `Please enter the PascalCase name of the ${generator}.`,
                validate: (v) => (!v || !isPascalCase(v)) ? '❌ The PascalCase name is not valid. Please try again.' : null,
            });
            if (!name) return null;

            const definition = await runner.input({
                prompt: `Please enter the definition of the ${generator}. Example: name:string age:integer`,
                validate: (v) => (v && !DEFINITION.test(v)) ? '❌ The definition is not valid. Please try again.' : null,
                optional: true,
            });
            if (definition === null) return null;

            return { name, args: [generator, name, definition.trim()].filter(Boolean).join(' ') };
        },
    });
}

// `rails g thecore:<kind>_action`.
function actionCommand(kind) {
    return generatorCommand({
        what: `${kind} action`,
        async collect(runner, target) {
            const name = await runner.input({
                prompt: `Please enter the snake_case name of the ${kind} action.`,
                validate: (v) => (!v || !/^[a-z0-9_]+$/.test(v)) ? '❌ The snake_case name is not valid. Please try again.' : null,
            });
            if (!name) return null;
            if (fs.existsSync(target.actionFile(`${kind}_action`, name))) {
                throw new Error(`${name} already exists in ${target.label}.`);
            }
            return { name, args: `thecore:${kind}_action ${name}` };
        },
    });
}

module.exports = { recordCommand, actionCommand };

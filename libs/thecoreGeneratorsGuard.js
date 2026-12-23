'use strict';

const fs = require('fs');
const path = require('path');
const vscode = require('vscode');
const { hasThecoreGenerators } = require('./check');

// 3.24 is the first thecore_generators that finds ATOMs in the Workspace's atoms/ (`--atom=NAME`);
// an older one looks in vendor/submodules/ and refuses.
const GEM_LINE = 'gem "thecore_generators", "~> 3.24"';

const ACTION_LABEL = 'Add & Bundle Install';

const WARNING_MESSAGE =
    'thecore_generators is missing from this app\'s Gemfile. Without it, `rails generate model`/`migration` silently ' +
    'fall back to plain Rails behavior (no ATOM-aware file placement, no inverse-association wiring), and the ' +
    '`thecore:*` generators and `rails thecore:check_practices` don\'t exist.';

// Matches a literal `group :development do ... end` block (not `group :development, :test do`,
// which loads in the test env too: thecore_generators must stay dev-only, thecore's ADR 0002).
// Non-greedy so a Gemfile with several `do...end` blocks after this one doesn't get swallowed.
const DEVELOPMENT_GROUP_REGEX = /group :development do\n([\s\S]*?)\nend/;

// Reuses an existing bare `group :development do` block (Rails' own default Gemfile ships one),
// else adds one at the end of the file.
function insertGemIntoDevelopmentGroup(gemfileContent, gemLine) {
    const match = gemfileContent.match(DEVELOPMENT_GROUP_REGEX);
    if (match) {
        const [fullBlock, blockBody] = match;
        const patchedBlock = `group :development do\n${blockBody}\n  ${gemLine}\nend`;
        return gemfileContent.replace(fullBlock, () => patchedBlock);
    }
    const separator = gemfileContent.endsWith('\n') ? '' : '\n';
    return `${gemfileContent}${separator}\ngroup :development do\n  ${gemLine}\nend\n`;
}

/**
 * Makes sure the host app at `appDir` has thecore_generators in its Gemfile. When it doesn't, only
 * an explicit confirmation adds it (in a `group :development` block) and runs `bundle install`.
 *
 * @returns {Promise<boolean>} false when the user dismissed the warning: the caller must stop
 */
async function ensureThecoreGenerators(ctx, appDir) {
    const gemfile = path.join(appDir, 'Gemfile');
    const content = fs.readFileSync(gemfile, 'utf8');
    if (hasThecoreGenerators(content)) return true;

    ctx.log('⚠️ thecore_generators is missing from the Gemfile.');
    const choice = await vscode.window.showWarningMessage(WARNING_MESSAGE, ACTION_LABEL);
    if (choice !== ACTION_LABEL) {
        ctx.log('❌ thecore_generators prompt was dismissed; aborting.');
        return false;
    }

    ctx.log('📝 Adding thecore_generators to the Gemfile (group :development).');
    fs.writeFileSync(gemfile, insertGemIntoDevelopmentGroup(content, GEM_LINE));
    await ctx.exec('bundle install', appDir);
    return true;
}

module.exports = { ensureThecoreGenerators, insertGemIntoDevelopmentGroup, ACTION_LABEL };

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

// The release workflow publishes with no stored token (thecore_devcontainer#101, #110). Open VSX and
// the Marketplace each trust this workflow by its file name, main.yml: renaming it breaks both.
const WORKFLOW = path.join(__dirname, '..', '.github', 'workflows', 'main.yml');

describe('Release workflow (.github/workflows/main.yml)', () => {
    const text = fs.readFileSync(WORKFLOW, 'utf8');
    const workflow = yaml.load(text);
    const job = workflow.jobs.publish;
    const steps = job.steps;
    const stepRunning = (pattern) => steps.find(step => pattern.test(step.run || ''));

    describe('permissions and credentials', () => {
        it('grants nothing by default; the publish job may write the release and ask for an identity token', () => {
            assert.deepStrictEqual(workflow.permissions, {});
            assert.deepStrictEqual(job.permissions, { contents: 'write', 'id-token': 'write' });
        });

        it('uses no stored token: the only secret is the run\'s own GITHUB_TOKEN', () => {
            const secrets = [...text.matchAll(/secrets\.([A-Za-z_][A-Za-z0-9_]*)/g)].map(m => m[1]);
            assert.deepStrictEqual([...new Set(secrets)], ['GITHUB_TOKEN']);
            assert.doesNotMatch(text, /OVSX_PAT|VSCE_PAT|--pat\b/);
        });

        it('leaves no npm script that publishes with a token from a terminal', () => {
            const scripts = Object.values(require('../package.json').scripts);
            assert.deepStrictEqual(scripts.filter(script => /vsce publish|ovsx publish/.test(script)), []);
        });
    });

    describe('Open VSX', () => {
        it('publishes with trusted publishing required, never with a token', () => {
            const step = stepRunning(/ovsx publish/);
            assert.ok(step, 'no ovsx publish step');
            assert.match(step.run, /--trusted-publishing\b/);
            assert.doesNotMatch(step.run, /--pat|-p\s/);
            assert.ok(!step.env || !('OVSX_PAT' in step.env), 'OVSX_PAT given to the step');
            assert.notStrictEqual(step['continue-on-error'], true, 'a refused Open VSX must fail the run');
        });
    });

    describe('Marketplace', () => {
        const step = stepRunning(/vsce publish/);

        it('publishes through trusted publishing, as the last step', () => {
            assert.ok(step, 'no vsce publish step');
            assert.match(step.run, /vsce publish --oidc\b/);
            assert.strictEqual(steps.indexOf(step), steps.length - 1);
        });

        // The 3.16.1 trial was accepted (thecore_devcontainer#110): a refusal is now a failed release
        it('fails the run when the Marketplace refuses it, like Open VSX', () => {
            assert.notStrictEqual(step['continue-on-error'], true);
            assert.strictEqual(step.run.trim(), 'npx vsce publish --oidc --skip-duplicate --packagePath "$VSIX"');
        });
    });

    describe('one packaged file, everywhere', () => {
        const find = stepRunning(/release-vsix find/);
        const packaging = stepRunning(/npm run package/);
        const release = stepRunning(/release-vsix release/);
        const openVsx = stepRunning(/ovsx publish/);
        const marketplace = stepRunning(/vsce publish/);

        it('looks for the released file, packages once, then the GitHub release, Open VSX, the Marketplace in this order', () => {
            const order = [find, packaging, release, openVsx, marketplace].map(s => steps.indexOf(s));
            assert.ok(order.every(i => i >= 0), `missing step: ${order}`);
            assert.deepStrictEqual([...order].sort((a, b) => a - b), order);
            assert.strictEqual(steps.filter(s => /vsce package|npm run package/.test(s.run || '')).length, 1);
        });

        it('hands the same file, $VSIX, to all three', () => {
            assert.match(packaging.run, /echo "VSIX=.*" >> "\$GITHUB_ENV"/);
            for (const s of [release, openVsx, marketplace]) assert.match(s.run, /"\$VSIX"/, s.name);
        });

        // A re-run after a registry failed: the released file was audited and tested when it was packaged,
        // and an advisory published since must not stop the other registry from getting it.
        it('neither audits, tests nor packages again when the release already has the file', () => {
            for (const s of [stepRunning(/npm audit/), stepRunning(/npm test/), packaging]) {
                assert.strictEqual(s.if, "env.VSIX == ''", s.name);
            }
            for (const s of [release, openVsx, marketplace]) assert.strictEqual(s.if, undefined, s.name);
        });

        it('a re-run passes over the registry that already has the version', () => {
            for (const s of [openVsx, marketplace]) assert.match(s.run, /--skip-duplicate\b/, s.name);
        });

        it('releases the version of the tag, or the one given by hand', () => {
            assert.strictEqual(job.env.VERSION, '${{ inputs.version || github.ref_name }}');
            for (const s of [find, release]) assert.match(s.run, /"\$VERSION"/, s.name);
        });
    });

    // A tag can be moved: in a job that can publish, code from outside GitHub's own actions is pinned.
    it('runs no third-party action that is not pinned by commit', () => {
        const others = steps.map(s => s.uses).filter(uses => uses && !uses.startsWith('actions/'));
        assert.deepStrictEqual(others.filter(uses => !/@[0-9a-f]{40}$/.test(uses)), []);
    });
});

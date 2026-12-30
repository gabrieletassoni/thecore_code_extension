'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

// The release workflow's script, run as the workflow runs it, with a `gh` stand-in on the PATH: it runs
// `--jq` on the repository's releases (RELEASES) and records every call that would change something.
const SCRIPT = path.join(__dirname, '..', '.github', 'scripts', 'release-vsix');
const GH = `#!/usr/bin/env bash
case "$1 $2" in
  "api repos/me/ext/releases") while [ "$1" != --jq ]; do shift; done; [ -z "$API_DOWN" ] || exit 1; jq -r "$2" <<< "$RELEASES" ;;
  "api repos/me/ext/commits/refs/tags/3.2.0") echo tagged-commit ;;
  "api -H") [[ "$*" == *" repos/me/ext/releases/assets/7" ]] && printf 'released bytes' ;;
  *) echo "$*" >> "$CHANGES" ;;
esac
`;

describe('Release script (.github/scripts/release-vsix)', () => {
    let dir;
    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-vsix-'));
        fs.mkdirSync(path.join(dir, 'bin'));
        fs.writeFileSync(path.join(dir, 'bin', 'gh'), GH, { mode: 0o755 });
        fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"ext","version":"3.2.0"}');
    });
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    const read = (name) => fs.existsSync(path.join(dir, name)) ? fs.readFileSync(path.join(dir, name), 'utf8') : '';
    const release = (over = {}) => ({ id: 1, tag_name: '3.2.0', draft: false, assets: [{ id: 7, name: 'ext-3.2.0.vsix', state: 'uploaded' }], ...over });
    const run = (args, { releases = [], env = {} } = {}) => {
        const result = spawnSync('bash', [SCRIPT, ...args], {
            cwd: dir, encoding: 'utf8',
            env: {
                ...process.env, PATH: `${path.join(dir, 'bin')}:${process.env.PATH}`, RELEASES: JSON.stringify(releases),
                CHANGES: path.join(dir, 'changes'), GITHUB_ENV: path.join(dir, 'env'),
                GITHUB_REPOSITORY: 'me/ext', GITHUB_SHA: 'tagged-commit', API_DOWN: '', ...env
            }
        });
        return { status: result.status, output: result.stdout + result.stderr };
    };

    describe('find: the file already released', () => {
        it('takes the .vsix attached to the release, so a re-run publishes the same bytes', () => {
            const { status, output } = run(['find', '3.2.0'], { releases: [release()] });
            assert.strictEqual(status, 0, output);
            assert.strictEqual(read('env'), 'VSIX=ext-3.2.0.vsix\n');
            assert.strictEqual(read('ext-3.2.0.vsix'), 'released bytes');
        });

        it('takes it whatever the checkout holds: a run started by hand on a later commit', () => {
            const { status, output } = run(['find', '3.2.0'], { releases: [release()], env: { GITHUB_SHA: 'later' } });
            assert.strictEqual(status, 0, output);
            assert.strictEqual(read('env'), 'VSIX=ext-3.2.0.vsix\n');
        });

        it('finds nothing on a first release, or when the upload never finished', () => {
            const unfinished = release({ assets: [{ id: 7, name: 'ext-3.2.0.vsix', state: 'starter' }] });
            for (const releases of [[], [release({ tag_name: '3.1.0' })], [release({ assets: [] })], [unfinished]]) {
                const { status, output } = run(['find', '3.2.0'], { releases });
                assert.strictEqual(status, 0, output);
                assert.strictEqual(read('env'), '');
            }
        });

        it('refuses to package code that is not the tag\'s, and says what to do', () => {
            const { status, output } = run(['find', '3.2.0'], { env: { GITHUB_SHA: 'later' } });
            assert.notStrictEqual(status, 0);
            assert.match(output, /start the workflow from the tag 3\.2\.0/);
        });

        it('refuses a version that is not package.json\'s', () => {
            fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"ext","version":"3.1.0"}');
            assert.notStrictEqual(run(['find', '3.2.0']).status, 0);
        });

        it('fails when GitHub does not answer, instead of packaging again', () => {
            assert.notStrictEqual(run(['find', '3.2.0'], { releases: [release()], env: { API_DOWN: '1' } }).status, 0);
        });
    });

    describe('release: the GitHub release holds the file', () => {
        const publish = (releases) => {
            const { status, output } = run(['release', '3.2.0', 'ext-3.2.0.vsix'], { releases });
            assert.strictEqual(status, 0, output);
            return read('changes').split('\n').filter(Boolean);
        };

        it('creates it on the existing tag', () => {
            assert.deepStrictEqual(publish([]), ['release create 3.2.0 ext-3.2.0.vsix --verify-tag --title 3.2.0 --notes ']);
        });

        it('changes nothing when the release already has the file', () => {
            assert.deepStrictEqual(publish([release()]), []);
        });

        it('adds the file to a release without it, never replacing one', () => {
            assert.deepStrictEqual(publish([release({ assets: [] })]), ['release upload 3.2.0 ext-3.2.0.vsix']);
        });

        it('publishes a release left as a draft', () => {
            assert.deepStrictEqual(publish([release({ draft: true })]), ['release edit 3.2.0 --draft=false']);
        });
    });

    it('refuses a version that is not x.y.z', () => {
        for (const version of ['', 'v3.2.0', '3.2.0" or true']) {
            assert.strictEqual(run(['find', version]).status, 2, version);
        }
    });
});

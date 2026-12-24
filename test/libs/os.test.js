'use strict';

const assert = require('assert');
const os = require('os');

const { execShell, execShellAllowNonZero, reasonOf } = require('../../libs/os');

function oc() {
    return { appendLine: () => {}, append: () => {} };
}

describe('libs/os', () => {
    // ── execShell ─────────────────────────────────────────────────────────────

    describe('execShell', () => {
        it('resolves with stdout when the command succeeds', async () => {
            const result = await execShell('echo thecore_test', os.tmpdir(), oc());
            assert.ok(result.includes('thecore_test'), `unexpected stdout: ${result}`);
        });

        it('keeps the output of a command that prints more than Node\'s default limit', async () => {
            const size = 3 * 1024 * 1024;
            const result = await execShell(`head -c ${size} /dev/zero | tr '\\0' x`, os.tmpdir(), oc());
            assert.strictEqual(result.length, size);
        });

        it('shows the output of a failed command', async () => {
            const lines = [];
            await assert.rejects(execShell('echo half_done; exit 1', os.tmpdir(),
                { appendLine: line => lines.push(line), append: () => {} }));
            assert.ok(lines.some(line => line.includes('half_done')));
        });

        it('rejects when the command exits with a non-zero code', async () => {
            await assert.rejects(
                execShell('node -e "process.exit(1)"', os.tmpdir(), oc()),
                (err) => err !== null
            );
        });
    });

    // ── execShellAllowNonZero ────────────────────────────────────────────────

    describe('execShellAllowNonZero', () => {
        it('resolves with stdout when the command succeeds', async () => {
            const result = await execShellAllowNonZero('echo thecore_test', os.tmpdir(), oc());
            assert.ok(result.includes('thecore_test'), `unexpected stdout: ${result}`);
        });

        it('resolves with stdout when the command exits non-zero but still printed output ' +
            '(the check_practices "violations found" case)', async () => {
            const result = await execShellAllowNonZero(
                'node -e "console.log(\'thecore_test\'); process.exit(1)"',
                os.tmpdir(),
                oc()
            );
            assert.ok(result.includes('thecore_test'), `unexpected stdout: ${result}`);
        });

        it('rejects when the command exits non-zero and produced no stdout at all', async () => {
            await assert.rejects(
                execShellAllowNonZero('node -e "process.exit(1)"', os.tmpdir(), oc()),
                (err) => err !== null
            );
        });
    });

    // ── reasonOf ──────────────────────────────────────────────────────────────

    describe('reasonOf', () => {
        it('is the last line of a failed command\'s stderr', async () => {
            const error = await execShell('echo first >&2; echo "tool: last" >&2; exit 1', os.tmpdir(), oc())
                .catch(err => err);
            assert.strictEqual(reasonOf(error), 'tool: last');
        });
    });
});

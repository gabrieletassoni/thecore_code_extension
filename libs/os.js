const exec = require('child_process').exec;

/**
 * Shared implementation behind execShell/execShellAllowNonZero - both stream progress dots to
 * outputChannel and resolve/reject the same way, differing only in which (err, out) outcomes
 * count as a rejection. Kept private (not exported) so the two public functions below stay the
 * only entry points and their doc comments stay the authoritative description of each contract.
 *
 * @param {string} cmd - The command to execute.
 * @param {string} workingDirectory - The working directory where the command will be executed.
 * @param {vscode.OutputChannel} outputChannel - The output channel where the stdout and stderr will be redirected.
 * @param {(err: Error|null, out: string) => boolean} shouldReject - Given the exec callback's
 *   (err, out), returns whether this outcome should reject the promise.
 */
const runShell = (cmd, workingDirectory, outputChannel, shouldReject) =>
    new Promise((resolve, reject) => {
        // Write to outputchannel an hourglass element followed by the description of what's happening
        outputChannel.appendLine(`⌛ Running command ${cmd}`);

        const interval = setInterval(() => {
            outputChannel.append('.');
        }, 800);

        // Node kills the command beyond maxBuffer, 1 MiB by default: a new app's output can pass it.
        exec(cmd, { cwd: workingDirectory, maxBuffer: 256 * 1024 * 1024 }, (err, out, stderr) => {
            outputChannel.appendLine("\n Command finished, collecting output:");
            clearInterval(interval);

            if (shouldReject(err, out)) {
                if (out) outputChannel.appendLine(out);
                outputChannel.appendLine(` ❌ ${err}`);
                return reject(err);
            }
            if (stderr) outputChannel.appendLine(stderr);
            outputChannel.appendLine(` ✅ ${out}`);
            return resolve(out);
        });
    });

/**
 * Executes a shell command.
 *
 * @param {string} command - The command to execute.
 * @param {string} workingDirectory - The working directory where the command will be executed.
 * @param {vscode.OutputChannel} outputChannel - The output channel where the stdout and stderr will be redirected.
 */
const execShell = (cmd, workingDirectory, outputChannel) =>
    runShell(cmd, workingDirectory, outputChannel, (err) => !!err);

/**
 * Executes a shell command whose exit code alone does not indicate failure -
 * `rails thecore:check_practices --json` (checkPractices.js) exits non-zero
 * whenever an error-severity violation remains (thecore_generators >= 3.21.0;
 * warnings alone exit 0), which is its normal, expected reporting
 * convention (mirroring linters like RuboCop/ESLint), not an error. Verified
 * directly (`node -e "require('child_process').exec(...)"`) that Node's own
 * exec callback error object does *not* carry stdout in this runtime, so
 * `execShell`'s reject-on-any-error behavior would silently discard the
 * `--json` payload on every run that actually found something to report -
 * the overwhelmingly common case for an audit command. This variant only
 * rejects when nothing was captured at all (a genuine failure to run the
 * command, e.g. `bundle install` itself failing before check_practices ever
 * starts); any other outcome - success or a "violations found" non-zero
 * exit - resolves with whatever stdout was produced, leaving it to the
 * caller to validate the payload's shape.
 *
 * Deliberately a separate function rather than a behavior change to `execShell` itself: every
 * other command relies on `execShell` rejecting on a real failure (a refused `rails g`, a
 * `thecore-workspace` error).
 *
 * @param {string} command - The command to execute.
 * @param {string} workingDirectory - The working directory where the command will be executed.
 * @param {vscode.OutputChannel} outputChannel - The output channel where the stdout and stderr will be redirected.
 */
const execShellAllowNonZero = (cmd, workingDirectory, outputChannel) =>
    runShell(cmd, workingDirectory, outputChannel, (err, out) => !!err && !out);

/**
 * Why a command failed, in one line for a dialog: a failed `exec` error's message is the command
 * followed by its whole stderr, whose last line says what went wrong.
 */
const reasonOf = (error) => {
    const lines = String(error.message).split('\n').map(line => line.trim()).filter(Boolean);
    return lines[lines.length - 1] || 'see the output window.';
};

module.exports = {
    execShell,
    execShellAllowNonZero,
    reasonOf
};

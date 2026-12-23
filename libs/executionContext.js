'use strict';

const vscode = require('vscode');
const { execShell, execShellAllowNonZero } = require('./os');

// What one command invocation gets: the right-clicked folder (null from the Command Palette),
// its output channel and the shell.
class ExecutionContext {
    constructor(channelName, folder) {
        this._channel = vscode.window.createOutputChannel(channelName);
        this.folder = folder ? (folder.fsPath !== undefined ? folder.fsPath : folder) : null;
    }

    log(message) { this._channel.appendLine(message); }
    show() { this._channel.show(); }

    // An error the user must see: in the output channel and as a dialog.
    fail(message) {
        this.log(`❌ ${message}`);
        vscode.window.showErrorMessage(message);
    }

    succeed(message) {
        this.log(`✅ ${message}`);
        vscode.window.showInformationMessage(message);
    }

    async exec(cmd, cwd) {
        return execShell(cmd, cwd, this._channel);
    }

    // Used only by checkPractices.js: see execShellAllowNonZero's own comment for why a non-zero
    // exit isn't necessarily a failure for that one caller.
    async execAllowNonZero(cmd, cwd) {
        return execShellAllowNonZero(cmd, cwd, this._channel);
    }
}

module.exports = { ExecutionContext };
